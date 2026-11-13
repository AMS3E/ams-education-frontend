"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { css, cx } from "@/styled-system/css";
import { ac, textPx, type Status } from "../tokens";
import { Icon } from "../icons";
import { SearchInput } from "../Dropdown";
import { FilterMenu, type FilterOption } from "../FilterMenu";
import { Surface, PageHeader, Button, Segmented, StatusPill, EmptyState, AddTile, PictureLabel, pictureButtonClass, FrostedBar } from "../ui";
import { SkeletonKeyframes } from "../Skeleton";
import RefreshButton from "../RefreshButton";
import ProgramsTabs from "./ProgramsTabs";
import NewProgramDialog from "./NewProgramDialog";
import { useI18n, useT } from "../i18n";
import type { ProgramItem } from "@/lib/admin/programs";

/* -------------------------------------------------------------------------- *
 * Programs — the "streaming shelf" (owner's pick, 2026-11-05).
 *
 * Programs are recognised by their poster, so the poster IS the card: the
 * title sits on the picture over a soft dark fade, and every program shares ONE
 * grid (owner, 2026-11-11: no "Live" / "Drafts" headings; the Status menu
 * narrows it). A program that is not live wears a "Draft" or "In review" chip
 * so it still stands out. Newest first (owner's call, readPrograms).
 *
 * Clicking a card opens the program page (header + episodes). On hover
 * (always visible on touch screens) a "View" quick link appears — only for
 * published programs, and it opens the program on the WORDPRESS site
 * (`siteUrl`, set by the BFF; owner, 2026-11-12), so it never leads nowhere.
 *
 * The cards have the POSTERS' OWN SHAPE. Measured 2026-11-05: all 21 program
 * posters are portrait at 0.58 (346×600, 1080×1873, 1153×2000, 1384×2400),
 * so the card is `aspect-ratio: 346 / 600` and the whole poster shows. The old
 * grid cropped them to squares (losing a third of every poster) and kept
 * square corners so the radius would not shave the art; with nothing cropped
 * the cards take the usual 16px radius.
 *
 * The List view stays for scanning names.
 * -------------------------------------------------------------------------- */

/** The pill's words for a raw WordPress status (the glossary's). */
function statusKey(raw: string): "status.published" | "status.pending" | "status.draft" {
  return raw === "publish" ? "status.published" : raw === "pending" ? "status.pending" : "status.draft";
}

function statusDisplay(raw: string): Status {
  if (raw === "publish") return "Published";
  if (raw === "pending") return "Pending";
  return "Draft";
}

const isKhmer = (s: string) => /[ក-៿]/.test(s);

export default function ProgramsView({
  programs,
  loading,
  error,
  fetchedAt,
  refreshing,
  onRefresh,
}: {
  programs: ProgramItem[];
  loading: boolean;
  error: boolean;
  fetchedAt: number | undefined;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const { t, intl } = useI18n();
  // The Status menu (owner, 2026-11-11: "decide for me" on Programs filters),
  // the same dropdown as the Articles one. "" = every status.
  const STATUS_OPTIONS: FilterOption[] = [
    { label: t("programs.filterAll"), value: "" },
    { label: t("programs.filterLive"), value: "publish" },
    { label: t("status.pending"), value: "pending" },
    { label: t("programs.filterDrafts"), value: "draft" },
  ];
  const num = (n: number) => n.toLocaleString(intl);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [statusOpen, setStatusOpen] = useState(false);
  const [view, setView] = useState<"shelf" | "list">("shelf");
  const [creating, setCreating] = useState(false);

  // Case-insensitive: Khmer has no case, but half these titles are Latin.
  const q = search.trim().toLowerCase();
  const filtering = !!q || !!status;
  const list = programs.filter((p) => (!q || p.title.toLowerCase().includes(q)) && (!status || p.status === status));
  const clearFilters = () => {
    setSearch("");
    setStatus("");
  };

  const sub = loading
    ? t("status.loading")
    : filtering
      ? t("programs.subMatch", { shown: num(list.length), total: num(programs.length) })
      : t("programs.subCount", { live: num(programs.filter((p) => p.status === "publish").length) });

  let body: React.ReactNode;
  if (loading) {
    body = <WallSkeleton />;
  } else if (error) {
    body = (
      <Surface>
        <EmptyState icon="x" title={t("programs.loadFailed")} body={t("programs.wpNoAnswer")} />
      </Surface>
    );
  } else if (list.length === 0) {
    body = (
      <Surface>
        <EmptyState
          icon="programs"
          title={filtering ? t("programs.noneMatch") : t("programs.noneYet")}
          body={filtering ? t("programs.noneMatchBody") : t("programs.noneYetBody")}
          action={filtering ? <Button onClick={clearFilters}>{t("programs.clearFilters")}</Button> : null}
        />
      </Surface>
    );
  } else if (view === "shelf") {
    body = (
      <PosterWall items={list} onNew={() => setCreating(true)} />
    );
  } else {
    // Two programs a row (owner, 2026-11-11, "like the tags"): a compact
    // two-column list instead of the full-width table, one column on a
    // narrow screen. Each row is one link: poster, name, status.
    body = (
      <Surface>
        <div className={listGrid}>
          {list.map((p) => (
            <ProgramRow key={p.id} p={p} />
          ))}
        </div>
        {/* One call returns every program — no page to turn, so the count alone. */}
        <div
          className={css({ padding: "12px 24px", fontSize: "13px", fontVariantNumeric: "tabular-nums" })}
          style={{ borderTop: `1px solid ${ac.rowLine}`, color: ac.muted }}
        >
          {list.length === programs.length
            ? t("programs.count", { count: num(programs.length) })
            : t("programs.nOfTotal", { shown: num(list.length), total: num(programs.length) })}
        </div>
      </Surface>
    );
  }

  return (
    <div>
      <PageHeader
        inlineSub
        title={t("programs.title")}
        sub={sub}
        actions={
          <>
            <ProgramsTabs />
            <RefreshButton fetchedAt={fetchedAt} refreshing={refreshing} onRefresh={onRefresh} />
          </>
        }
      />

      {/* Tools row: the white capsule at the left, like Articles and Media
          (2026-11-11, now that it holds search AND a Status menu; with search
          alone it read as a box around a box), the view switch and New
          program at the right. */}
      <div className={css({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px", marginBottom: "24px" })}>
        <div
          className={css({ display: "inline-flex", flexWrap: "wrap", alignItems: "center", columnGap: "4px", rowGap: "6px", maxWidth: "100%", minWidth: 0, padding: "6px", borderRadius: "26px" })}
          style={{ background: ac.surface, boxShadow: ac.shadowSm }}
        >
          <form onSubmit={(e) => e.preventDefault()} role="search" className={css({ display: "flex", width: "360px", maxWidth: "100%", margin: "0 4px 0 0" })}>
            <SearchInput placeholder={t("programs.searchPlaceholder")} value={search} onValueChange={setSearch} round />
          </form>
          <FilterMenu
            icon="filter"
            label={t("programs.status")}
            options={STATUS_OPTIONS}
            value={status}
            onSelect={setStatus}
            searchPlaceholder={t("programs.findStatus")}
            noMatch={t("programs.noStatusMatch")}
            width={220}
            searchable={false}
            open={statusOpen}
            onToggle={() => setStatusOpen((o) => !o)}
            onClose={() => setStatusOpen(false)}
          />
        </div>
        <div className={css({ display: "flex", alignItems: "center", gap: "12px", marginLeft: "auto" })}>
          <Segmented
            ariaLabel={t("programs.view")}
            value={view}
            onChange={setView}
            options={[
              { value: "shelf", label: t("programs.viewGrid") },
              { value: "list", label: t("programs.viewList") },
            ]}
          />
          <Button variant="primary" icon="plus" onClick={() => setCreating(true)} className={css({ flex: "none" })}>
            {t("programs.newProgram")}
          </Button>
        </div>
      </div>

      {body}

      {creating ? <NewProgramDialog onClose={() => setCreating(false)} /> : null}
    </div>
  );
}

// The List view's grid, the same as the Tags list: two columns from 900px,
// one below, a 6px inset so a row's hover pill sits inside the card corner.
const listGrid = css({
  display: "grid",
  gridTemplateColumns: "minmax(0, 1fr)",
  columnGap: "4px",
  padding: "6px",
  "@media (min-width: 900px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
});

/** One program in the List view: poster, name, status pill at the right. */
function ProgramRow({ p }: { p: ProgramItem }) {
  const t = useT();
  return (
    <Link
      href={`/admin/programs/${p.id}`}
      className={css({
        display: "flex",
        alignItems: "center",
        gap: "14px",
        minWidth: 0,
        padding: "8px 12px 8px 8px",
        borderRadius: "12px",
        transition: "background-color token(durations.adminFast) ease",
        _pointerHover: { background: "var(--colors-admin-fill)" },
        _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-2px" },
      })}
    >
      {p.poster ? (
        // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail; next/image needs remotePatterns for the S3 host
        <img src={p.poster} alt="" loading="lazy" style={{ width: 72, height: 48, objectFit: "cover", borderRadius: 10, display: "block", flex: "none", background: ac.surface3 }} />
      ) : (
        <div style={{ width: 72, height: 48, borderRadius: 10, flex: "none", background: ac.fill }} />
      )}
      <span
        className={css({ flex: 1, minWidth: 0, fontWeight: 500, lineHeight: 1.45, lineClamp: 2 })}
        style={{ fontSize: textPx(isKhmer(p.title) ? 15.5 : 15) }}
      >
        {p.title}
      </span>
      <span className={css({ flex: "none" })}>
        <StatusPill status={statusDisplay(p.status)} label={t(statusKey(p.status))} />
      </span>
    </Link>
  );
}

// Edge to edge (owner, 2026-11-11): no gap between posters, like a wall of
// covers. The WALL is one rounded panel (wallPanel) so it sits on the page
// like every other card; the posters inside stay square.
const shelfGrid = css({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))",
  gap: 0,
});

// The wall as one card (owner's pick "Rounded panel + filled last row" off a
// preview, 2026-11-11): 20px outer corners, a soft shadow, the posters
// clipped inside. Without it the square block of posters floated on the gray
// ground, the only hard-edged thing on the screen.
const wallPanel = css({
  borderRadius: "20px",
  overflow: "hidden",
  boxShadow: "var(--shadows-admin-sm)",
  // Safari drops the rounded clip on a child with a transform (the hover
  // zoom) unless the clip gets its own layer.
  isolation: "isolate",
});

/** How many columns the auto-fill grid has right now, read off the grid itself
 *  from a ResizeObserver callback (0 until the first measure). */
function useGridCols(ref: React.RefObject<HTMLDivElement | null>): number {
  const [cols, setCols] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setCols(getComputedStyle(el).gridTemplateColumns.split(" ").filter(Boolean).length);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return cols;
}

/** The wall while it loads (2026-11-12, owner: the old one "looks off and
 *  odd": a checkerboard of two grays and a ragged last row). Now: exactly two
 *  FULL rows of poster-shaped tiles in one tone, a hairline apart, each with
 *  a short title bar at its foot where the name will be, breathing gently in
 *  a wave from left to right (still under reduced motion). */
function WallSkeleton() {
  const gridRef = useRef<HTMLDivElement>(null);
  const cols = useGridCols(gridRef) || 6;
  const t = useT();
  return (
    <div aria-busy aria-label={t("programs.loadingPrograms")} className={wallPanel}>
      <div ref={gridRef} className={cx(shelfGrid, css({ gap: "2px" }))} style={{ background: ac.surface }}>
        {Array.from({ length: cols * 2 }, (_, i) => (
          <div
            key={i}
            className={css({ position: "relative", aspectRatio: "346 / 600", animation: "admin-pulse 1.6s ease-in-out infinite", _motionReduce: { animation: "none" } })}
            style={{ background: ac.skeletonBase, animationDelay: `${(i % cols) * 90}ms` }}
          >
            <span className={css({ position: "absolute", left: "14px", bottom: "16px", height: "10px", borderRadius: "5px" })} style={{ width: `${42 + ((i * 37) % 36)}%`, background: ac.skeletonSheen }} />
          </div>
        ))}
      </div>
      <SkeletonKeyframes />
    </div>
  );
}

/** The poster wall: the posters, then plain tiles filling an unfinished last
 *  row, the last of them a "New program" tile, so the rounded panel always
 *  ends in a straight edge. The column count is read off the grid itself
 *  (auto-fill decides it by width), from a ResizeObserver callback. */
function PosterWall({ items, onNew }: { items: ProgramItem[]; onNew: () => void }) {
  const gridRef = useRef<HTMLDivElement>(null);
  const cols = useGridCols(gridRef);
  const t = useT();

  const empty = cols > 0 ? (cols - (items.length % cols)) % cols : 0;

  return (
    <div className={wallPanel}>
      <div ref={gridRef} className={shelfGrid}>
        {items.map((p, i) => (
          <PosterCard key={p.id} p={p} index={i} />
        ))}
        {Array.from({ length: empty }, (_, k) =>
          k === empty - 1 ? (
            <AddTile key="new" icon="plus" label={t("programs.newProgram")} ground="surface" onClick={onNew} className={css({ aspectRatio: "346 / 600" })} />
          ) : (
            <div key={`fill-${k}`} aria-hidden className={css({ aspectRatio: "346 / 600" })} style={{ background: ac.fill }} />
          ),
        )}
      </div>
    </div>
  );
}

/** One program: the poster is the card, the name on a frosted strip at its
 *  foot. The poster link and the quick actions are SIBLINGS (an anchor cannot
 *  hold anchors).
 *
 *  Owner's picks off the preview (2026-11-11): a LIGHT SWEEP across the
 *  poster on hover, the FROSTED NAME BAR, the posters RISING IN one after
 *  another on load, and QUICK ACTIONS (+ Episode / Edit / View) on hover.
 *  Every motion sits behind _motionSafe. */
function PosterCard({ p, index }: { p: ProgramItem; index: number }) {
  const t = useT();
  return (
    <div
      className={css({
        position: "relative",
        aspectRatio: "346 / 600",
        overflow: "hidden",
        // No shadow: touching cards would cast it onto each other.
        _pointerHover: { "& [data-quick]": { opacity: 1, transform: "none" } },
        _focusWithin: { "& [data-quick]": { opacity: 1, transform: "none" } },
        _motionSafe: {
          animation: "adminRise 550ms token(easings.adminOut) both",
          _pointerHover: { "& [data-art]": { transform: "scale(1.04)" }, "& [data-sweep]": { transform: "translateX(120%)", transition: "transform 900ms ease" } },
        },
      })}
      // Stagger capped at the 20th card, so a long wall never waits a second.
      style={{ background: ac.surface3, animationDelay: `${Math.min(index, 20) * 45}ms` }}
    >
      <Link
        href={`/admin/programs/${p.id}`}
        aria-label={t("programs.openProgram", { title: p.title })}
        className={css({ position: "absolute", inset: 0, display: "block", _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-3px" } })}
      >
        {p.poster ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail; next/image needs remotePatterns for the S3 host
          <img
            data-art
            src={p.poster}
            alt=""
            loading="lazy"
            className={css({ width: "100%", height: "100%", objectFit: "cover", display: "block", transition: "transform 400ms token(easings.adminOut)" })}
          />
        ) : (
          <span data-art className={css({ display: "grid", placeItems: "center", width: "100%", height: "100%" })} style={{ color: ac.muted }}>
            <Icon name="programs" size={32} strokeWidth={1.6} />
          </span>
        )}
        {/* The light sweep: a soft band that glides across on hover. */}
        <span
          data-sweep
          aria-hidden
          className={css({ position: "absolute", inset: 0, pointerEvents: "none", background: "linear-gradient(105deg, transparent 35%, rgba(255,255,255,0.28) 50%, transparent 65%)", transform: "translateX(-120%)" })}
        />
        {/* The frosted name bar: blurred glass, so the name reads on bright
            posters (the cream ones) as well as dark. */}
        <FrostedBar className={css({ padding: "44px 14px 12px", fontWeight: 600, lineHeight: 1.4 })} style={{ fontSize: textPx(isKhmer(p.title) ? 15.5 : 15) }}>
          <span className={css({ display: "block", lineClamp: 2 })}>{p.title}</span>
        </FrostedBar>
        {p.status !== "publish" ? (
          <PictureLabel className={css({ position: "absolute", top: "10px", left: "10px" })}>{t(statusKey(p.status))}</PictureLabel>
        ) : null}
      </Link>

      {/* Quick actions: on hover or keyboard focus; always on touch screens.
          + Episode and Edit open the program page with that dialog already
          open (?do=episode / ?do=edit, read by EpisodesList / ProgramHero). */}
      <div
        data-quick
        className={css({
          position: "absolute",
          top: "10px",
          right: "10px",
          display: "flex",
          flexDirection: "column",
          alignItems: "flex-end",
          gap: "6px",
          opacity: 0,
          transform: "translateY(-4px)",
          transition: "opacity token(durations.adminFast) ease, transform 250ms token(easings.adminOut)",
          "@media (hover: none)": { opacity: 1, transform: "none" },
        })}
      >
        <Link href={`/admin/programs/${p.id}?do=episode`} className={pictureButtonClass("white")} aria-label={t("programs.newEpisodeOf", { title: p.title })}>
          <Icon name="plus" size={13} strokeWidth={2.4} />
          {t("common.episode")}
        </Link>
        <Link href={`/admin/programs/${p.id}?do=edit`} className={pictureButtonClass("white")} aria-label={t("programs.editDetailsOf", { title: p.title })}>
          <Icon name="pencil" size={13} strokeWidth={2.2} />
          {t("action.edit")}
        </Link>
        {p.siteUrl ? (
          <a href={p.siteUrl} target="_blank" rel="noopener noreferrer" className={pictureButtonClass("white")} aria-label={t("programs.viewOnSiteOf", { title: p.title })}>
            <Icon name="external" size={13} strokeWidth={2.2} />
            {t("programs.viewShort")}
          </a>
        ) : null}
      </div>
    </div>
  );
}

