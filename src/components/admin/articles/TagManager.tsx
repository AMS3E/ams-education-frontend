"use client";

import { useRouter, usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { css } from "@/styled-system/css";
import { ac } from "../tokens";
import { SearchInput } from "../Dropdown";
import { Surface, PageHeader, Button, Input, EmptyState, IconButton, Segmented, DeleteButton } from "../ui";
import { Bar, SkeletonKeyframes } from "../Skeleton";
import RefreshButton from "../RefreshButton";
import ArticlesTabs from "./ArticlesTabs";
import type { TagItem, TagListResult } from "@/lib/admin/tags";
import type { TagSort } from "@/lib/admin/constants";
import { createTag, deleteTag, renameTag } from "@/lib/admin/screen-actions";
import { useI18n, useT } from "../i18n";
import type { MessageKey } from "@/lib/i18n";
import { storiesLabel } from "./article-i18n";

/* -------------------------------------------------------------------------- *
 * Tags (2026-11-05 redesign, same family as Categories).
 *
 * 5.7k tags, so the list stays paged — 40 at a time, in TWO columns on wide
 * screens so the width is used (house rule). Search and the order switch sit
 * directly above the list: Most used (fast path), A–Z and Least used (WP
 * REST, ~4s a page — the fast path only knows most-used order). Least used is
 * the clean-up view: unused tags (0 stories) collect at the top.
 *
 * A 320px SIDE PANEL on the right: "New tag" at rest; pick a tag and it shows
 * how many stories use it, Rename (new — the web address stays the same) and
 * Delete. Below 1280px it moves above the list.
 *
 * The story count stays plain text: the Articles list cannot filter by tag
 * yet, so it has nowhere to lead (owner's rule: no pretend links).
 *
 * Writes are OPTIMISTIC (house rule): a new tag shows at the top of the list,
 * a rename or delete shows at once, and each rolls back with the reason if
 * WordPress refuses; the overlay is dropped once fresh data has arrived.
 * -------------------------------------------------------------------------- */

interface Query {
  search: string;
  page: number;
  sort: TagSort;
}

type Result = { ok: boolean; error?: string };

interface Overlay {
  rename: Map<number, string>;
  del: Set<number>;
  /** New tags, with a temporary negative id until the refetch. */
  create: TagItem[];
}

const EMPTY: Overlay = { rename: new Map(), del: new Set(), create: [] };

const SORTS: { value: TagSort; label: MessageKey }[] = [
  { value: "used", label: "articles.tagm.mostUsed" },
  { value: "name", label: "articles.tagm.az" },
  { value: "least", label: "articles.tagm.leastUsed" },
];

const sectionLabel = css({ fontSize: "13px", fontWeight: 500, marginBottom: "6px" });

export default function TagManager({
  result,
  loading,
  fetching,
  error: loadError,
  fetchedAt,
  refreshing,
  onRefresh,
  onMutated,
  query,
  perPage,
}: {
  result: TagListResult;
  loading: boolean;
  fetching: boolean;
  error: boolean;
  fetchedAt: number | undefined;
  refreshing: boolean;
  onRefresh: () => void;
  /** Refetch the tags after a successful write; resolves when fresh data is in. */
  onMutated: () => Promise<unknown>;
  query: Query;
  perPage: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { t, intl } = useI18n();
  const num = (n: number) => n.toLocaleString(intl);
  const [overlay, setOverlay] = useState<Overlay>(EMPTY);
  // The picked tag itself (not just its id): it stays in the panel while you
  // page or search away from it.
  const [picked, setPicked] = useState<TagItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const tempId = useRef(-1);

  const go = (next: Partial<Query>) => {
    const merged = { ...query, page: 1, ...next };
    const p = new URLSearchParams();
    if (merged.search) p.set("q", merged.search);
    if (merged.sort !== "used") p.set("sort", merged.sort);
    if (merged.page > 1) p.set("page", String(merged.page));
    const qs = p.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const onSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = new FormData(e.currentTarget).get("q");
    go({ search: typeof v === "string" ? v.trim() : "" });
  };

  /** Apply the overlay to a tag (rename), or drop it (deleted). */
  const view = (t: TagItem): TagItem | null => (overlay.del.has(t.id) ? null : { ...t, name: overlay.rename.get(t.id) ?? t.name });
  const items = [...overlay.create, ...result.items].map(view).filter((t): t is TagItem => t !== null);
  // The freshest copy of the picked tag: the loaded row when it is on this
  // page (its count stays current), else the copy taken when it was picked.
  const fresh = picked ? (result.items.find((i) => i.id === picked.id) ?? picked) : null;
  const pickedView = fresh ? view(fresh) : null;

  const { total, totalPages } = result;
  const start = total === 0 ? 0 : (query.page - 1) * perPage + 1;
  const end = start === 0 ? 0 : start + result.items.length - 1;

  /** Show the change, send it, drop the overlay once fresh data is in — or
   *  roll back and say why. */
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

  const create = (name: string) => {
    const id = tempId.current--;
    void write(
      (o) => ({ ...o, create: [{ id, name, slug: "", count: 0 }, ...o.create] }),
      (o) => ({ ...o, create: o.create.filter((tag) => tag.id !== id) }),
      () => createTag(name),
      t("articles.tags.createFailed"),
    );
  };

  const rename = (tag: TagItem, name: string) => {
    void write(
      (o) => ({ ...o, rename: new Map(o.rename).set(tag.id, name) }),
      (o) => {
        const m = new Map(o.rename);
        m.delete(tag.id);
        return { ...o, rename: m };
      },
      () => renameTag(tag.id, name),
      t("articles.tagm.renameFailed"),
    ).then((ok) => {
      // Keep the panel's copy current once WordPress has it.
      if (ok) setPicked((p) => (p && p.id === tag.id ? { ...p, name } : p));
    });
  };

  const remove = (tag: TagItem) => {
    void write(
      (o) => ({ ...o, del: new Set(o.del).add(tag.id) }),
      (o) => {
        const d = new Set(o.del);
        d.delete(tag.id);
        return { ...o, del: d };
      },
      () => deleteTag(tag.id),
      t("articles.cats.deleteFailed", { name: tag.name }),
    ).then((ok) => {
      if (ok) setPicked((p) => (p && p.id === tag.id ? null : p));
    });
  };


  return (
    <div>
      <PageHeader
        inlineSub
        title={t("articles.tagm.title")}
        sub={
          loading
            ? t("status.loading")
            : query.search
              ? t(total === 1 ? "articles.tagm.countMatchOne" : "articles.tagm.countMatch", { count: num(total), q: query.search })
              : t(total === 1 ? "articles.tagm.countOne" : "articles.tagm.count", { count: num(total) })
        }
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
        {/* The side panel: sticky beside the list on wide screens, above it below 1280px. */}
        <div className={css({ order: -1, minWidth: 0, "@media (min-width: 1280px)": { order: 1, position: "sticky", top: "16px" } })}>
          <Surface form className={css({ padding: "20px" })}>
            {pickedView ? (
              <TagPanel
                key={pickedView.id}
                tag={pickedView}
                onClose={() => setPicked(null)}
                onRename={(name) => rename(pickedView, name)}
                onDelete={() => remove(pickedView)}
              />
            ) : (
              <NewTagPanel onCreate={create} />
            )}
          </Surface>
        </div>

        <div className={css({ display: "flex", flexDirection: "column", gap: "16px", minWidth: 0 })}>
          {/* Search and order sit directly above what they change. */}
          <div className={css({ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" })}>
            <form onSubmit={onSearch} role="search" className={css({ width: "280px", maxWidth: "100%" })}>
              <SearchInput placeholder={t("articles.tagm.search")} name="q" defaultValue={query.search} key={query.search} />
            </form>
            <Segmented ariaLabel={t("articles.tagm.order")} value={query.sort} options={SORTS.map((o) => ({ value: o.value, label: t(o.label) }))} onChange={(v) => go({ sort: v })} />
            {query.sort === "least" ? (
              <span className={css({ fontSize: "13px" })} style={{ color: ac.muted }}>
                {t("articles.tagm.unusedFirst")}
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

          <Surface>
            {loading && !loadError ? (
              <div className={listGrid} aria-busy>
                {Array.from({ length: 12 }, (_, i) => (
                  <div key={i} className={css({ padding: "12px 16px" })}>
                    <Bar w={i % 3 ? 140 : 200} h={14} />
                  </div>
                ))}
                <SkeletonKeyframes />
              </div>
            ) : loadError ? (
              <EmptyState icon="x" title={t("articles.tagm.loadFailed")} body={t("articles.list.noAnswer")} />
            ) : items.length === 0 ? (
              <EmptyState
                icon="tag"
                title={t(query.search ? "articles.tagm.noMatch" : "articles.tagm.noneYet")}
                body={t(query.search ? "articles.list.tryShorter" : "articles.list.createFirst")}
                action={query.search ? <Button onClick={() => go({ search: "" })}>{t("articles.tagm.clearSearch")}</Button> : null}
              />
            ) : (
              <div className={listGrid} style={{ opacity: fetching && !loading ? 0.55 : 1, transition: "opacity .15s" }}>
                {items.map((tag) => (
                  <TagRow key={tag.id} t={tag} selected={tag.id === pickedView?.id} onSelect={() => setPicked(tag)} />
                ))}
              </div>
            )}

            {/* Footer: what is shown, and the pager. */}
            <div
              className={css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "12px 24px", fontSize: "13px", flexWrap: "wrap", fontVariantNumeric: "tabular-nums" })}
              style={{ borderTop: `1px solid ${ac.rowLine}`, color: ac.muted }}
            >
              <span>{loading ? <Bar w={140} h={13} /> : total === 0 ? t("articles.list.noResults") : t("articles.list.showing", { start: num(start), end: num(end), total: num(total) })}</span>
              <span className={css({ display: "inline-flex", alignItems: "center", gap: "4px" })}>
                <IconButton name="chevronLeft" label={t("articles.list.prevPage")} size="sm" disabled={query.page <= 1} onClick={() => go({ page: query.page - 1 })} />
                <span className={css({ padding: "0 6px" })} style={{ color: ac.sub }}>
                  {t("articles.list.pageOf", { page: num(query.page), pages: num(Math.max(1, totalPages)) })}
                </span>
                <IconButton name="chevronRight" label={t("articles.list.nextPage")} size="sm" disabled={query.page >= totalPages} onClick={() => go({ page: query.page + 1 })} />
              </span>
            </div>
          </Surface>
        </div>
      </div>

    </div>
  );
}

// Two columns from 900px (the list's own width), one below; 6px inset like the
// Categories cards so a row's hover pill sits inside the card's corner.
const listGrid = css({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  columnGap: "4px",
  padding: "6px",
  "@media (min-width: 900px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
});

/** One tag: name over slug (selects it into the panel), its story count at the right. */
function TagRow({ t, selected, onSelect }: { t: TagItem; selected: boolean; onSelect: () => void }) {
  const { t: tr, intl } = useI18n();
  const saving = t.id < 0;
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={saving}
      aria-pressed={selected}
      className={css({
        display: "flex",
        alignItems: "center",
        gap: "12px",
        minWidth: 0,
        padding: "8px 12px",
        border: 0,
        borderRadius: "12px",
        background: "transparent",
        font: "inherit",
        color: "inherit",
        textAlign: "left",
        cursor: "pointer",
        transition: "background-color token(durations.adminFast) ease",
        _pointerHover: { background: "var(--colors-admin-fill)" },
        "&[aria-pressed=true]": { background: "var(--colors-admin-fill-hover)" },
        _disabled: { cursor: "default" },
        _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-2px" },
      })}
    >
      <span className={css({ display: "grid", flex: 1, minWidth: 0, lineHeight: 1.35 })}>
        <span className={css({ fontSize: "14.5px", fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>{t.name}</span>
        <span className={css({ fontSize: "12.5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })} style={{ color: ac.muted }}>
          {saving ? tr("status.saving") : decodeSlug(t.slug)}
        </span>
      </span>
      <span className={css({ flex: "none", fontSize: "13px", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" })} style={{ color: t.count === 0 ? ac.faint : ac.sub }}>
        {saving ? "" : t.count === 0 ? tr("articles.tagm.unused") : storiesLabel(tr, t.count, intl)}
      </span>
    </button>
  );
}

/** Khmer slugs come back percent-encoded ("%e1%9e%8f…"); show them as text. */
function decodeSlug(slug: string): string {
  try {
    return decodeURIComponent(slug);
  } catch {
    return slug;
  }
}

/** The panel at rest: create a tag. */
function NewTagPanel({ onCreate }: { onCreate: (name: string) => void }) {
  const t = useT();
  const [name, setName] = useState("");
  const submit = () => {
    const n = name.trim();
    if (!n) return;
    onCreate(n);
    setName("");
  };
  return (
    <div>
      <h2 className={css({ margin: 0, fontSize: "17px", fontWeight: 600, letterSpacing: "-0.01em", "[lang=km] &": { letterSpacing: 0 } })}>{t("articles.tagm.new")}</h2>
      <p className={css({ margin: "2px 0 16px", fontSize: "13px", lineHeight: 1.5 })} style={{ color: ac.muted }}>
        {t("articles.tagm.newHint")}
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
          placeholder={t("articles.tagm.namePlaceholder")}
        />
      </label>
      <Button variant="primary" icon="plus" disabled={!name.trim()} onClick={submit} className={css({ width: "100%", marginTop: "16px" })}>
        {t("articles.tagm.create")}
      </Button>
    </div>
  );
}

/** The panel for one picked tag. Keyed per tag, so the draft starts fresh. */
function TagPanel({ tag: t, onClose, onRename, onDelete }: { tag: TagItem; onClose: () => void; onRename: (name: string) => void; onDelete: () => void }) {
  const { t: tr, intl } = useI18n();
  const stories = (n: number) => storiesLabel(tr, n, intl);
  const [name, setName] = useState(t.name);
  const renamed = name.trim() && name.trim() !== t.name;
  return (
    <div>
      <div className={css({ display: "flex", alignItems: "flex-start", gap: "8px" })}>
        <div className={css({ flex: 1, minWidth: 0 })}>
          <h2 className={css({ margin: 0, fontSize: "17px", fontWeight: 600, letterSpacing: "-0.01em", overflowWrap: "anywhere" })}>{t.name}</h2>
          <p className={css({ margin: "2px 0 0", fontSize: "13px", lineHeight: 1.5 })} style={{ color: ac.muted }}>
            {t.count === 0 ? tr("articles.tagm.notUsed") : tr("articles.tagm.usedOn", { stories: stories(t.count) })}
          </p>
        </div>
        <IconButton name="x" label={tr("action.close")} size="sm" onClick={onClose} />
      </div>

      <div className={css({ paddingTop: "16px", marginTop: "16px" })} style={{ borderTop: `1px solid ${ac.rowLine}` }}>
        <div className={sectionLabel} style={{ color: ac.sub }}>
          {tr("articles.cats.name")}
        </div>
        <div className={css({ display: "flex", gap: "8px" })}>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && renamed) onRename(name.trim());
            }}
            aria-label={tr("articles.tagm.namePlaceholder")}
          />
          <Button disabled={!renamed} onClick={() => onRename(name.trim())}>
            {tr("articles.cats.rename")}
          </Button>
        </div>
        <p className={css({ fontSize: "12.5px", margin: "6px 0 0", lineHeight: 1.5, overflowWrap: "anywhere" })} style={{ color: ac.muted }}>
          {tr("articles.cats.addressSame", { slug: decodeSlug(t.slug) })}
        </p>
      </div>

      <div className={css({ paddingTop: "16px", marginTop: "16px" })} style={{ borderTop: `1px solid ${ac.rowLine}` }}>
        {/* Two-step (2026-11-12): the armed words say what is lost. */}
        <DeleteButton size="sm" label={tr("articles.tagm.delete")} armedLabel={t.count > 0 ? tr("articles.tagm.deleteArmed", { stories: stories(t.count) }) : tr("articles.cats.clickToDelete")} onConfirm={onDelete} />
      </div>
    </div>
  );
}
