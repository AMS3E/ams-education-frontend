"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { css } from "@/styled-system/css";
import { ac } from "../tokens";
import { Icon } from "../icons";
import { SearchInput } from "../Dropdown";
import { Surface, PageHeader, Button, Input, EmptyState, GroupHeading, IconButton, buttonClass, Select, DeleteButton } from "../ui";
import { Bar, SkeletonKeyframes } from "../Skeleton";
import RefreshButton from "../RefreshButton";
import ArticlesTabs from "./ArticlesTabs";
import type { CategoryNode } from "@/lib/admin/categories";
import { createCategory, deleteCategory, renameCategory, setCategoryParent } from "@/lib/admin/screen-actions";
import { useI18n, useT } from "../i18n";
import { storiesLabel } from "./article-i18n";

/* -------------------------------------------------------------------------- *
 * Categories (2026-11-05 redesign — "grouped", the owner's go-ahead).
 *
 * The tree is shown the way people think about it on this site: each
 * TOP-LEVEL category is a group heading (house rule §9: title, count,
 * hairline), and its subcategories are rows in a card under it. A 320px SIDE
 * PANEL on the right does the work: with nothing picked it is the "New
 * category" form; pick a row (or a heading) and it shows that category — its
 * stories, rename, move, add a subcategory, delete. Below 1280px the panel
 * moves above the groups.
 *
 * Every story count is a link into Articles filtered to that category (the
 * list filters by category id, which — like WordPress's own `count` — means
 * stories filed DIRECTLY under it, not under its subcategories).
 *
 * Writes are OPTIMISTIC (house rule): the screen changes at once through a
 * small overlay over the loaded tree, the write goes to WordPress (~4s on this
 * host), and the overlay is dropped once fresh data has arrived — or rolled
 * back, with the reason shown, if WordPress refuses. The overlay mirrors what
 * WordPress itself does: deleting a category moves its subcategories up to its
 * own parent; renaming never changes the slug.
 * -------------------------------------------------------------------------- */

/** One level of indent inside an <option>. NON-BREAKING spaces: a select
 *  collapses ordinary leading whitespace, so plain spaces would flatten the
 *  hierarchy in every parent picker. */
const INDENT = "   ";

type Result = { ok: boolean; error?: string };

/** Changes shown before WordPress has confirmed them. */
interface Overlay {
  rename: Map<number, string>;
  move: Map<number, number>;
  del: Set<number>;
  /** New categories, with a temporary negative id until the refetch. */
  create: { id: number; name: string; parent: number }[];
}

const EMPTY: Overlay = { rename: new Map(), move: new Map(), del: new Set(), create: [] };

/** The loaded tree with the overlay applied, re-ordered depth-first (siblings
 *  keep the server's order; new ones go last until the refetch sorts them). */
function applyOverlay(categories: CategoryNode[], o: Overlay): CategoryNode[] {
  if (!o.rename.size && !o.move.size && !o.del.size && !o.create.length) return categories;
  let flat = categories.map((c) => ({ ...c, name: o.rename.get(c.id) ?? c.name, parent: o.move.get(c.id) ?? c.parent }));
  for (const id of o.del) {
    const gone = flat.find((c) => c.id === id);
    if (!gone) continue;
    flat = flat.filter((c) => c.id !== id).map((c) => (c.parent === id ? { ...c, parent: gone.parent } : c));
  }
  flat.push(...o.create.map((n) => ({ id: n.id, name: n.name, slug: "", parent: n.parent, count: 0, depth: 0 })));
  const kids = new Map<number, CategoryNode[]>();
  for (const c of flat) kids.set(c.parent, [...(kids.get(c.parent) ?? []), c]);
  const out: CategoryNode[] = [];
  const walk = (parent: number, depth: number) => {
    for (const c of kids.get(parent) ?? []) {
      out.push({ ...c, depth });
      walk(c.id, depth + 1);
    }
  };
  walk(0, 0);
  return out;
}



const sectionLabel = css({ fontSize: "13px", fontWeight: 500, marginBottom: "6px" });

/** A row's count, as a link into Articles filtered to the category. */
const countLink = css({
  display: "inline-flex",
  alignItems: "center",
  gap: "2px",
  flex: "none",
  height: "30px",
  padding: "0 6px 0 10px",
  borderRadius: "999px",
  fontSize: "13px",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "nowrap",
  color: "var(--colors-admin-sub)",
  transition: "background-color token(durations.adminFast) ease, color token(durations.adminFast) ease",
  _pointerHover: { background: "var(--colors-admin-fill)", color: "var(--colors-admin-accent-text)" },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
});

export default function CategoryManager({
  categories: loaded,
  loading,
  error: loadError,
  fetchedAt,
  refreshing,
  onRefresh,
  onMutated,
}: {
  categories: CategoryNode[];
  loading: boolean;
  error: boolean;
  fetchedAt: number | undefined;
  refreshing: boolean;
  onRefresh: () => void;
  /** Refetch the categories after a successful write; resolves when fresh data is in. */
  onMutated: () => Promise<unknown>;
}) {
  const { t, intl } = useI18n();
  const stories = (n: number) => storiesLabel(t, n, intl);
  const [overlay, setOverlay] = useState<Overlay>(EMPTY);
  const categories = useMemo(() => applyOverlay(loaded, overlay), [loaded, overlay]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tempId = useRef(-1);

  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const selected = selectedId !== null ? (byId.get(selectedId) ?? null) : null;

  const { childrenCount, descendantsOf } = useMemo(() => {
    const kids = new Map<number, number[]>();
    for (const c of categories) kids.set(c.parent, [...(kids.get(c.parent) ?? []), c.id]);
    const descendantsOf = (id: number): Set<number> => {
      const out = new Set<number>();
      const walk = (p: number) => {
        for (const k of kids.get(p) ?? []) {
          out.add(k);
          walk(k);
        }
      };
      walk(id);
      return out;
    };
    return { childrenCount: (id: number) => kids.get(id)?.length ?? 0, descendantsOf };
  }, [categories]);

  // Search keeps a match's ANCESTORS, so a hit two levels down still shows
  // inside its group instead of floating context-free.
  const q = search.trim().toLowerCase();
  const visible = useMemo(() => {
    if (!q) return categories;
    const keep = new Set<number>();
    for (const c of categories) {
      if (!c.name.toLowerCase().includes(q) && !c.slug.toLowerCase().includes(q)) continue;
      keep.add(c.id);
      let p = c.parent;
      while (p) {
        keep.add(p);
        p = byId.get(p)?.parent ?? 0;
      }
    }
    return categories.filter((c) => keep.has(c.id));
  }, [categories, q, byId]);

  // Depth-ordered list → groups: each top-level category with the rows under it.
  const groups = useMemo(() => {
    const out: { top: CategoryNode; rows: CategoryNode[] }[] = [];
    for (const c of visible) {
      if (c.depth === 0) out.push({ top: c, rows: [] });
      else out[out.length - 1]?.rows.push(c);
    }
    return out;
  }, [visible]);

  const tops = categories.filter((c) => c.depth === 0).length;

  /** The optimistic write: show it, send it, then drop the overlay once fresh
   *  data is in — or roll it back and say why. */
  const write = async (show: (o: Overlay) => Overlay, hide: (o: Overlay) => Overlay, send: () => Promise<Result>, fallback: string) => {
    setError(null);
    setOverlay(show);
    const res = await send();
    if (!res.ok) {
      setOverlay(hide);
      setError(res.error ?? fallback);
      return false;
    }
    await onMutated();
    setOverlay(hide);
    return true;
  };

  const create = (name: string, parent: number) => {
    const id = tempId.current--;
    void write(
      (o) => ({ ...o, create: [...o.create, { id, name, parent }] }),
      (o) => ({ ...o, create: o.create.filter((n) => n.id !== id) }),
      () => createCategory(name, parent),
      t("articles.cats.createFailed"),
    );
  };

  const rename = (id: number, name: string) =>
    void write(
      (o) => ({ ...o, rename: new Map(o.rename).set(id, name) }),
      (o) => {
        const m = new Map(o.rename);
        m.delete(id);
        return { ...o, rename: m };
      },
      () => renameCategory(id, name),
      t("articles.cats.renameFailed"),
    );

  const move = (id: number, parent: number) =>
    void write(
      (o) => ({ ...o, move: new Map(o.move).set(id, parent) }),
      (o) => {
        const m = new Map(o.move);
        m.delete(id);
        return { ...o, move: m };
      },
      () => setCategoryParent(id, parent),
      t("articles.cats.moveFailed"),
    );

  const remove = (c: CategoryNode) => {
    if (selectedId === c.id) setSelectedId(null);
    void write(
      (o) => ({ ...o, del: new Set(o.del).add(c.id) }),
      (o) => {
        const d = new Set(o.del);
        d.delete(c.id);
        return { ...o, del: d };
      },
      () => deleteCategory(c.id),
      t("articles.cats.deleteFailed", { name: c.name }),
    );
  };

  /** Parents a category may move under: everything except itself, its own
   *  subcategories (WordPress would silently make it top-level instead), and
   *  categories not saved yet. */
  const moveOptions = (id: number) => {
    const banned = descendantsOf(id);
    banned.add(id);
    return categories.filter((c) => !banned.has(c.id) && c.id > 0);
  };


  const panel = selected ? (
    <CategoryPanel
      key={selected.id}
      category={selected}
      path={pathOf(selected, byId)}
      kids={childrenCount(selected.id)}
      moveOptions={moveOptions(selected.id)}
      onClose={() => setSelectedId(null)}
      onRename={(name) => rename(selected.id, name)}
      onMove={(parent) => move(selected.id, parent)}
      onAddChild={(name) => create(name, selected.id)}
      onDelete={() => remove(selected)}
    />
  ) : (
    <NewCategoryPanel categories={categories.filter((c) => c.id > 0)} onCreate={create} />
  );

  return (
    <div>
      <PageHeader
        inlineSub
        title={t("articles.cats.title")}
        sub={loading ? t("status.loading") : t("articles.cats.sub", { count: categories.length, tops })}
        actions={
          <>
            <ArticlesTabs />
            <RefreshButton fetchedAt={fetchedAt} refreshing={refreshing} onRefresh={onRefresh} />
          </>
        }
      />

      <div
        className={css({
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          gap: "20px",
          alignItems: "start",
          "@media (min-width: 1280px)": { gridTemplateColumns: "minmax(0, 1fr) 320px" },
        })}
      >
        {/* The side panel: sticky beside the groups on wide screens, its top
            level with theirs; above them below 1280px. */}
        <div
          className={css({
            order: -1,
            minWidth: 0,
            "@media (min-width: 1280px)": { order: 1, position: "sticky", top: "16px" },
          })}
        >
          <Surface form className={css({ padding: "20px" })}>{panel}</Surface>
        </div>

        <div className={css({ display: "flex", flexDirection: "column", gap: "20px", minWidth: 0 })}>
          {/* Search sits directly above what it filters. */}
          <div className={css({ display: "flex", alignItems: "center", gap: "12px" })}>
            <div className={css({ width: "280px", maxWidth: "100%" })}>
              <SearchInput placeholder={t("articles.cats.search")} value={search} onValueChange={setSearch} />
            </div>
            {q ? (
              <span className={css({ fontSize: "14px" })} style={{ color: ac.sub }}>
                {t(visible.length === 1 ? "articles.cats.matchOne" : "articles.cats.matches", { count: visible.length })}
              </span>
            ) : null}
          </div>

          {error ? (
            <div
              role="alert"
              className={css({ display: "flex", alignItems: "center", gap: "10px", padding: "12px 16px", borderRadius: "16px", fontSize: "14px" })}
              style={{ background: ac.dangerTint, color: ac.danger }}
            >
              <span className={css({ flex: 1 })}>{error} {t("articles.list.nothingChanged")}</span>
              <IconButton name="x" label={t("articles.list.dismiss")} size="sm" onClick={() => setError(null)} />
            </div>
          ) : null}

          {loading && !loadError ? (
            <div className={css({ display: "flex", flexDirection: "column", gap: "20px" })} aria-busy>
              {[4, 3, 1].map((n, i) => (
                <div key={i} className={css({ display: "grid", gap: "10px" })}>
                  <Bar w={180} h={16} />
                  <Surface className={css({ padding: "8px" })}>
                    {Array.from({ length: n }, (_, j) => (
                      <div key={j} className={css({ padding: "12px 16px" })}>
                        <Bar w={j % 2 ? 160 : 220} h={14} />
                      </div>
                    ))}
                  </Surface>
                </div>
              ))}
              <SkeletonKeyframes />
            </div>
          ) : loadError ? (
            <Surface>
              <EmptyState icon="x" title={t("articles.cats.loadFailed")} body={t("articles.list.noAnswer")} />
            </Surface>
          ) : groups.length === 0 ? (
            <Surface>
              <EmptyState icon="folder" title={t(q ? "articles.cats.noMatch" : "articles.cats.noneYet")} body={t(q ? "articles.list.tryShorter" : "articles.list.createFirst")} />
            </Surface>
          ) : (
            groups.map(({ top, rows }) => (
              <section key={top.id} className={css({ display: "grid", gap: "10px" })} aria-label={top.name}>
                <GroupHeading
                  title={
                    <button
                      type="button"
                      onClick={() => setSelectedId(top.id)}
                      aria-pressed={selectedId === top.id}
                      className={css({
                        border: 0,
                        padding: 0,
                        background: "transparent",
                        font: "inherit",
                        color: "inherit",
                        cursor: "pointer",
                        _pointerHover: { color: "var(--colors-admin-accent-text)" },
                        "&[aria-pressed=true]": { color: "var(--colors-admin-accent-text)" },
                        _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px", borderRadius: "4px" },
                      })}
                    >
                      {top.name}
                    </button>
                  }
                  count={
                    top.id > 0 ? (
                      <Link href={`/admin/articles?category=${top.id}`} className={css({ _pointerHover: { color: "var(--colors-admin-accent-text)", textDecoration: "underline" } })}>
                        {stories(top.count)}
                      </Link>
                    ) : (
                      t("articles.cats.savingLower")
                    )
                  }
                />
                <Surface className={css({ padding: "6px" })}>
                  {rows.length === 0 ? (
                    <div className={css({ display: "flex", alignItems: "center", gap: "8px", padding: "8px 10px 8px 18px", fontSize: "14px" })} style={{ color: ac.muted }}>
                      <span className={css({ flex: 1 })}>{t("articles.cats.noSubcats")}</span>
                      {top.id > 0 ? (
                        <Button size="sm" variant="ghost" icon="plus" onClick={() => setSelectedId(top.id)}>
                          {t("articles.cats.addOne")}
                        </Button>
                      ) : null}
                    </div>
                  ) : (
                    rows.map((c) => <CategoryRow key={c.id} c={c} selected={c.id === selectedId} onSelect={() => setSelectedId(c.id)} />)
                  )}
                </Surface>
              </section>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/** "ព្រឹត្តិការណ៍ › ព័ត៌មាន" — the category's parents, top first. */
function pathOf(c: CategoryNode, byId: Map<number, CategoryNode>): string {
  const names: string[] = [];
  let p = c.parent;
  while (p) {
    const parent = byId.get(p);
    if (!parent) break;
    names.unshift(parent.name);
    p = parent.parent;
  }
  return names.join(" › ");
}

/** A subcategory row: name over slug (selects it into the panel), then its
 *  story count as a link into Articles. Two siblings, not nested controls. */
function CategoryRow({ c, selected, onSelect }: { c: CategoryNode; selected: boolean; onSelect: () => void }) {
  const { t, intl } = useI18n();
  const stories = (n: number) => storiesLabel(t, n, intl);
  const saving = c.id < 0;
  return (
    // The whole row takes the hover (and the picked state), not the inner
    // button — otherwise a picked row shows a second box inside itself.
    <div
      data-selected={selected || undefined}
      className={css({
        display: "flex",
        alignItems: "center",
        gap: "8px",
        borderRadius: "12px",
        transition: "background-color token(durations.adminFast) ease",
        _pointerHover: { background: "var(--colors-admin-fill)" },
        "&[data-selected]": { background: "var(--colors-admin-fill-hover)" },
      })}
    >
      <button
        type="button"
        onClick={onSelect}
        disabled={saving}
        aria-pressed={selected}
        className={css({
          flex: 1,
          minWidth: 0,
          display: "flex",
          alignItems: "center",
          gap: "10px",
          padding: "8px 10px",
          border: 0,
          borderRadius: "12px",
          background: "transparent",
          font: "inherit",
          color: "inherit",
          textAlign: "left",
          cursor: "pointer",
          _disabled: { cursor: "default" },
          _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-2px" },
        })}
        // A level under the first sits further in, with a soft elbow.
        style={{ paddingLeft: 10 + (c.depth - 1) * 24 }}
      >
        {c.depth > 1 ? (
          <span
            aria-hidden
            className={css({ width: "10px", height: "14px", flex: "none", marginTop: "-10px", borderLeft: "1.5px solid", borderBottom: "1.5px solid", borderBottomLeftRadius: "4px" })}
            style={{ borderColor: ac.border }}
          />
        ) : null}
        <span className={css({ display: "grid", minWidth: 0, lineHeight: 1.35 })}>
          <span
            className={css({ fontSize: "14.5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}
            // The first level under a heading leads; deeper levels are regular weight.
            style={{ fontWeight: c.depth === 1 ? 500 : 400 }}
          >
            {c.name}
          </span>
          <span className={css({ fontSize: "12.5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })} style={{ color: ac.muted }}>
            {saving ? t("status.saving") : c.slug}
          </span>
        </span>
      </button>
      {saving ? null : (
        <Link href={`/admin/articles?category=${c.id}`} className={countLink} aria-label={t("articles.cats.storiesIn", { stories: stories(c.count), name: c.name })}>
          {stories(c.count)}
          <Icon name="chevronRight" size={14} strokeWidth={2} />
        </Link>
      )}
    </div>
  );
}

function PanelSection({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={css({ paddingTop: "16px", marginTop: "16px" })} style={{ borderTop: `1px solid ${ac.rowLine}` }}>
      <div className={sectionLabel} style={{ color: ac.sub }}>
        {label}
      </div>
      {children}
    </div>
  );
}

/** The panel at rest: create a category. */
function NewCategoryPanel({
  categories,
  onCreate,
}: {
  categories: CategoryNode[];
  onCreate: (name: string, parent: number) => void;
}) {
  const t = useT();
  const [name, setName] = useState("");
  const [parent, setParent] = useState(0);
  const submit = () => {
    const n = name.trim();
    if (!n) return;
    onCreate(n, parent);
    setName("");
  };
  return (
    <div>
      <h2 className={css({ margin: 0, fontSize: "17px", fontWeight: 600, letterSpacing: "-0.01em", "[lang=km] &": { letterSpacing: 0 } })}>{t("articles.cats.new")}</h2>
      <p className={css({ margin: "2px 0 16px", fontSize: "13px", lineHeight: 1.5 })} style={{ color: ac.muted }}>
        {t("articles.cats.newHint")}
      </p>
      <label className={css({ display: "block" })}>
        <div className={sectionLabel} style={{ color: ac.sub }}>
          {t("articles.cats.name")}
        </div>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
          placeholder={t("articles.cats.namePlaceholder")}
        />
      </label>
      <label className={css({ display: "block", marginTop: "12px" })}>
        <div className={sectionLabel} style={{ color: ac.sub }}>
          {t("articles.cats.under")}
        </div>
        <Select value={parent} onChange={(e) => setParent(Number(e.target.value))}>
          <option value={0}>{t("articles.cats.topLevelOption")}</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{`${INDENT.repeat(c.depth)}${c.name}`}</option>
          ))}
        </Select>
      </label>
      <Button variant="primary" icon="plus" disabled={!name.trim()} onClick={submit} className={css({ width: "100%", marginTop: "16px" })}>
        {t("articles.cats.create")}
      </Button>
    </div>
  );
}

/** The panel for one picked category. Mounted per category (keyed), so its
 *  drafts start from that category every time. */
function CategoryPanel({
  category: c,
  path,
  kids,
  moveOptions,
  onClose,
  onRename,
  onMove,
  onAddChild,
  onDelete,
}: {
  category: CategoryNode;
  path: string;
  kids: number;
  moveOptions: CategoryNode[];
  onClose: () => void;
  onRename: (name: string) => void;
  onMove: (parent: number) => void;
  onAddChild: (name: string) => void;
  onDelete: () => void;
}) {
  const { t, intl } = useI18n();
  const stories = (n: number) => storiesLabel(t, n, intl);
  const [name, setName] = useState(c.name);
  const [parent, setParent] = useState(c.parent);
  const [child, setChild] = useState("");
  const saving = c.id < 0;
  const renamed = name.trim() && name.trim() !== c.name;
  const moved = parent !== c.parent;

  const addChild = () => {
    const n = child.trim();
    if (!n) return;
    onAddChild(n);
    setChild("");
  };

  return (
    <div>
      <div className={css({ display: "flex", alignItems: "flex-start", gap: "8px" })}>
        <div className={css({ flex: 1, minWidth: 0 })}>
          <h2 className={css({ margin: 0, fontSize: "17px", fontWeight: 600, letterSpacing: "-0.01em", overflowWrap: "anywhere" })}>{c.name}</h2>
          <p className={css({ margin: "2px 0 0", fontSize: "13px", lineHeight: 1.5 })} style={{ color: ac.muted }}>
            {path ? t("articles.cats.inPath", { path }) : t("articles.cats.topLevel")}
            {kids > 0 ? ` · ${t(kids === 1 ? "articles.cats.subcatOne" : "articles.cats.subcats", { count: kids })}` : ""}
          </p>
        </div>
        <IconButton name="x" label={t("action.close")} size="sm" onClick={onClose} />
      </div>

      {saving ? (
        <p className={css({ fontSize: "14px", marginTop: "16px" })} style={{ color: ac.muted }}>
          {t("articles.cats.savingToWp")}
        </p>
      ) : (
        <>
          <Link href={`/admin/articles?category=${c.id}`} className={buttonClass("secondary", "md", css({ width: "100%", marginTop: "16px" }))}>
            <Icon name="articles" size={16} strokeWidth={2} />
            {t("articles.cats.see", { stories: stories(c.count) })}
          </Link>

          <PanelSection label={t("articles.cats.name")}>
            <div className={css({ display: "flex", gap: "8px" })}>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && renamed) onRename(name.trim());
                }}
                aria-label={t("articles.cats.namePlaceholder")}
              />
              <Button disabled={!renamed} onClick={() => onRename(name.trim())}>
                {t("articles.cats.rename")}
              </Button>
            </div>
            <p className={css({ fontSize: "12.5px", margin: "6px 0 0", lineHeight: 1.5, overflowWrap: "anywhere" })} style={{ color: ac.muted }}>
              {t("articles.cats.addressSame", { slug: c.slug })}
            </p>
          </PanelSection>

          <PanelSection label={t("articles.cats.under")}>
            <div className={css({ display: "flex", gap: "8px" })}>
              <Select value={parent} onChange={(e) => setParent(Number(e.target.value))} aria-label={t("articles.cats.parent")}>
                <option value={0}>{t("articles.cats.topLevelOption")}</option>
                {moveOptions.map((o) => (
                  <option key={o.id} value={o.id}>{`${INDENT.repeat(o.depth)}${o.name}`}</option>
                ))}
              </Select>
              <Button disabled={!moved} onClick={() => onMove(parent)}>
                {t("articles.cats.move")}
              </Button>
            </div>
          </PanelSection>

          <PanelSection label={t("articles.cats.addSub")}>
            <div className={css({ display: "flex", gap: "8px" })}>
              <Input
                value={child}
                onChange={(e) => setChild(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") addChild();
                }}
                placeholder={t("articles.cats.subPlaceholder")}
                aria-label={t("articles.cats.subAria")}
              />
              <Button icon="plus" disabled={!child.trim()} onClick={addChild}>
                {t("articles.cats.add")}
              </Button>
            </div>
          </PanelSection>

          <div className={css({ paddingTop: "16px", marginTop: "16px" })} style={{ borderTop: `1px solid ${ac.rowLine}` }}>
            {/* Two-step (2026-11-12): the armed words say what happens to the children. */}
            <DeleteButton
              size="sm"
              label={t("articles.cats.delete")}
              armedLabel={kids > 0 ? t(kids === 1 ? "articles.cats.deleteArmedOne" : "articles.cats.deleteArmed", { count: kids }) : t("articles.cats.clickToDelete")}
              onConfirm={onDelete}
            />
          </div>
        </>
      )}
    </div>
  );
}
