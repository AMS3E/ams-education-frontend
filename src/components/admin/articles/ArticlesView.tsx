"use client";

import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useState, useRef } from "react";
import { css } from "@/styled-system/css";
import { ac, type Status } from "../tokens";
import { SearchInput, PrimaryButton } from "../Dropdown";
import { Surface, PageHeader, StatusPill, Badge, Table, Th, Td, Tr, TableFooter, Button, IconButton, EmptyState, textButtonClass, DeleteButton, Toast } from "../ui";
import { Bar, SkeletonKeyframes } from "../Skeleton";
import RefreshButton from "../RefreshButton";
import { fmtRange } from "../DateRangePopover";
import { FilterMenu, DateFilter, type FilterOption } from "../FilterMenu";
import ArticlesTabs from "./ArticlesTabs";
import { trashPost } from "@/lib/admin/screen-actions";
import LegacySiteChip, { startLegacyRefresh } from "../LegacySiteChip";
import { DEFAULT_STATUSES, parseDateRange, formatDateRange } from "@/lib/admin/constants";
import type { PostListResult } from "@/lib/admin/posts";
import { isPastSiteDate } from "@/lib/admin/site-time";
import { useI18n } from "../i18n";
import type { MessageKey } from "@/lib/i18n";
import { siteDay, siteRelative, siteTime, statusLabel } from "./article-i18n";
import type { CategoryNode } from "@/lib/admin/categories";
import type { AuthorOption } from "@/lib/admin/users";

// The status switch. No counts beside the labels: the list API returns one
// total per query, not a count per status (owner's call 2026-11-05: leave out
// what the API does not offer yet). "In review" is WordPress's `pending`.
// The Status menu (a dropdown like Category / Author since 2026-11-11, owner;
// it was a segmented switch). "" = every status, which the URL spells
// DEFAULT_STATUSES; the menu treats "" as "nothing picked", like the others.
const STATUS_OPTIONS: { key: MessageKey; value: string }[] = [
  { key: "articles.list.allStatuses", value: "" },
  { key: "status.published", value: "publish" },
  { key: "status.scheduled", value: "future" },
  { key: "status.pending", value: "pending" },
  { key: "articles.list.drafts", value: "draft" },
];

// Date presets. A custom window rides in `date` as "YYYY-MM-DD..YYYY-MM-DD"
// (parseDateRange), set from the From / To half of the Date menu.
const DATE_OPTIONS: { key: MessageKey; value: string }[] = [
  { key: "articles.list.anyTime", value: "" },
  { key: "articles.list.last7", value: "7d" },
  { key: "time.last30", value: "30d" },
  { key: "articles.list.thisYear", value: "year" },
];

function statusDisplay(raw: string): Status {
  if (raw === "publish") return "Published";
  if (raw === "future") return "Scheduled";
  if (raw === "pending") return "Pending";
  if (raw === "private") return "Private";
  return "Draft";
}

/** wp-admin's own label for a scheduled post whose time has passed without
 *  WP-Cron publishing it. Now that cron runs, this should be rare — which is
 *  exactly why it must be loud when it does show. */
function missedSchedule(status: string, dateRaw: string): boolean {
  return status === "future" && isPastSiteDate(dateRaw);
}
const labelOf = (opts: { label: string; value: string }[], value: string) =>
  opts.find((o) => o.value === value)?.label ?? value;

/** WordPress display names here are often "Khmer | English" (measured on the
 *  live author list 2026-11-05); others are English only. English leads, the
 *  Khmer rides under it — "" when there is none. */
function splitName(name: string): { en: string; km: string } {
  const i = name.indexOf("|");
  if (i < 0) return { en: name.trim(), km: "" };
  return { en: name.slice(i + 1).trim(), km: name.slice(0, i).trim() };
}

function initialsOf(name: string): string {
  const parts = name.replace(/^(mr|ms|mrs|m)\.?\s+/i, "").split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** The live WordPress site — where a row's View / Preview link lands. */
const WP_ORIGIN =
  process.env.NEXT_PUBLIC_WP_ORIGIN ?? "https://education.ams.com.kh";

/**
 * Where "View" (published) / "Preview" (anything else) goes. `?p=<id>` is the
 * one URL form WordPress resolves without the rewrite layer — core
 * canonicalises it to the real permalink with a 301, Custom Permalinks
 * applied — and it is what fast.php's `ams_fast_permalink()` already hands
 * the Programs editor. The list rows carry no permalink of their own (the
 * fast path runs under SHORTINIT and cannot compute one) and deriving it from
 * the slug is off the table — see `previewHref` in ArticleEditor.
 *
 * CAVEAT, measured 2026-09-08: the site's page cache answers `/?p=…` for an
 * ANONYMOUS visitor with the cached home page (200, home canonical); with a
 * `wordpress_logged_in_*` cookie the same URL 301s to the permalink. So View
 * and Preview both need a wp-admin session in the same browser — the same
 * condition the editor's "Preview in new tab" has carried since 2026-08-19.
 */
function viewHref(id: number, status: string): string {
  return status === "publish"
    ? `${WP_ORIGIN}/?p=${id}`
    : `${WP_ORIGIN}/?p=${id}&preview=true`;
}

/**
 * The row's REAL permalink — the pretty URL WordPress computed, category path
 * and Custom Permalinks override included — resolved through the BFF (one
 * core REST call, ~4s on this host) once a row is rested on or reached by
 * keyboard, so that by the time View is clicked it is a genuine <a href> to
 * the live page (middle-click, right-click-copy and the status-bar preview
 * all need a real href) and Copy URL has something worth pasting. For a
 * published post it also sidesteps the `/?p=` caveat above: the pretty URL
 * opens for an anonymous reader, so a copied link can be shared.
 *
 * PUBLISHED posts only. An unpublished one has no pretty URL yet (WordPress's
 * own `link` for it IS the ?p= form) and its Preview must keep
 * `&preview=true`, so those stay on viewHref. Falls back to viewHref on any
 * failure — a flaky request must never leave the link doing nothing.
 */
async function resolvePostLink(id: number, status: string): Promise<string> {
  if (status !== "publish") return viewHref(id, status);
  try {
    const res = await fetch(`/api/admin/posts/${id}/link`, { headers: { accept: "application/json" } });
    if (res.ok) {
      const body = (await res.json()) as { link?: string };
      if (body.link) return body.link;
    }
  } catch {
    // Network hiccup — the always-correct fallback below.
  }
  return viewHref(id, status);
}

/** How long the pointer must REST on a row before its permalink is fetched.
 *  A mouse sweeping down the list crosses every row, and each resolve is a
 *  ~4s core REST call on this host — twenty fired at once would queue behind
 *  each other in WordPress and slow the admin for everyone. Keyboard focus
 *  skips the wait: Tab lands deliberately. */
const PREFETCH_DWELL_MS = 200;

interface Query {
  search: string;
  status: string;
  category: string;
  author: string;
  date: string;
  page: number;
}

export default function ArticlesView({
  result,
  error,
  loading,
  fetching,
  fetchedAt,
  refreshing,
  onRefresh,
  onTrashed,
  query,
  perPage,
  categories,
  authors,
}: {
  result: PostListResult | null;
  error: boolean;
  /** First-ever load (nothing cached): the table renders skeleton rows. */
  loading: boolean;
  /** Any in-flight fetch (page turn, background refetch): rows dim slightly. */
  fetching: boolean;
  /** When the shown data was pulled from WordPress; absent until loaded. */
  fetchedAt: number | undefined;
  refreshing: boolean;
  onRefresh: () => void;
  onTrashed: () => void;
  query: Query;
  perPage: number;
  categories: CategoryNode[];
  authors: AuthorOption[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { t, locale, intl } = useI18n();
  const statusOptions: FilterOption[] = STATUS_OPTIONS.map((o) => ({ label: t(o.key), value: o.value }));
  const dateOptions = DATE_OPTIONS.map((o) => ({ label: t(o.key), value: o.value }));
  const num = (n: number) => n.toLocaleString(intl);
  // Which toolbar menu is open — one at a time.
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  // The applied custom window, or null for a preset / no date filter.
  const customRange = parseDateRange(query.date);
  const [trashingId, setTrashingId] = useState<number | null>(null);
  // A refusal from WordPress, shown as a Toast (the row's Trash is the
  // two-step DeleteButton since 2026-11-12: no confirm box).
  const [trashError, setTrashError] = useState<string | null>(null);

  // Real permalinks by post id, resolved by prefetchLink — see
  // resolvePostLink. A row missing here still has viewHref to fall back on.
  const [linkCache, setLinkCache] = useState<Record<number, string>>({});
  // Rows mid-resolve (so a re-entered row is not fetched twice) and the one
  // row currently waiting out PREFETCH_DWELL_MS. Refs: neither renders.
  const inFlightRef = useRef<Set<number>>(new Set());
  const dwellRef = useRef<{ id: number; timer: number } | null>(null);
  // "Copy URL" feedback: the row whose link is being fetched for the copy,
  // and the row that just copied ("Copied!" for a moment). Cleared by id, so
  // a stale timer from one row can't blank out a fresher copy on another.
  const [copyingId, setCopyingId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const resolveInto = (id: number, status: string) => {
    if (inFlightRef.current.has(id)) return;
    inFlightRef.current.add(id);
    void resolvePostLink(id, status).then((link) => {
      inFlightRef.current.delete(id);
      setLinkCache((prev) => (prev[id] ? prev : { ...prev, [id]: link }));
    });
  };
  const cancelDwell = () => {
    if (!dwellRef.current) return;
    window.clearTimeout(dwellRef.current.timer);
    dwellRef.current = null;
  };
  /** A row rested on (after the dwell) or focused (at once): resolve its
   *  link. Unpublished rows never fetch — their Preview link is already
   *  final (see resolvePostLink). */
  const prefetchLink = (id: number, status: string, immediate = false) => {
    if (status !== "publish" || linkCache[id]) return;
    if (immediate) {
      cancelDwell();
      resolveInto(id, status);
      return;
    }
    if (dwellRef.current?.id === id) return;
    cancelDwell();
    dwellRef.current = {
      id,
      timer: window.setTimeout(() => {
        dwellRef.current = null;
        resolveInto(id, status);
      }, PREFETCH_DWELL_MS),
    };
  };

  // Row-level "copy URL". The hover has usually cached the permalink by now,
  // and that path is a plain writeText. When it hasn't, the copy still goes
  // through in ONE click: the clipboard is handed a promise (ClipboardItem)
  // rather than awaited first, because Safari and Firefox only honour a
  // clipboard write inside the user gesture, and a ~4s fetch between the
  // click and writeText() is well past it. Browsers without ClipboardItem
  // get the plain await. An unpublished post copies its Preview link — it
  // has no other URL yet. Lives on the row (a Link), so it swallows the
  // navigation like trash() does.
  const copyUrl = async (e: React.MouseEvent, id: number, status: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (copyingId !== null) return;
    const cached = linkCache[id];
    const pending = cached ? null : resolvePostLink(id, status);
    if (pending) setCopyingId(id);
    try {
      if (cached) {
        await navigator.clipboard.writeText(cached);
      } else if (typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([
          new ClipboardItem({ "text/plain": pending!.then((t) => new Blob([t], { type: "text/plain" })) }),
        ]);
      } else {
        await navigator.clipboard.writeText(await pending!);
      }
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 1500);
    } catch {
      // Clipboard permission denied or unavailable — nothing to recover into.
    } finally {
      if (pending) {
        setCopyingId(null);
        const link = await pending;
        setLinkCache((prev) => (prev[id] ? prev : { ...prev, [id]: link }));
      }
    }
  };

  // Row-level "move to trash". Lives on the row (a Link), so the handler must
  // swallow the navigation.
  /** `slug` is for the public-page refresh after a trash (trashPost). */
  const doTrash = async (target: { id: number; title: string; status: string; slug: string }) => {
    if (trashingId) return;
    setTrashingId(target.id);
    setTrashError(null);
    const res = await trashPost(target.id, target.status === "publish" ? target.slug : undefined);
    setTrashingId(null);
    if (!res.ok) {
      setTrashError(`“${target.title}”: ${res.error ?? t("articles.row.trashFailed")}`);
      return;
    }
    onTrashed(); // invalidate the client posts cache (the action busted the server tag)
    // A LIVE article leaves a ghost behind on the legacy site: its cached page
    // plus every listing that still shows it. Same purge as publishing (the
    // plugin reconstructs the pre-trash URL — see afa 1.17.1); drafts and
    // scheduled posts never had public pages, so nothing to clear for them.
    if (target.status === "publish") startLegacyRefresh(target.id);
  };

  const go = (next: Partial<Omit<Query, "page">> & { page?: number }) => {
    const merged = { ...query, page: 1, ...next };
    const p = new URLSearchParams();
    if (merged.search) p.set("q", merged.search);
    if (merged.status && merged.status !== DEFAULT_STATUSES)
      p.set("status", merged.status);
    if (merged.category) p.set("category", merged.category);
    if (merged.author) p.set("author", merged.author);
    if (merged.date) p.set("date", merged.date);
    if (merged.page > 1) p.set("page", String(merged.page));
    const qs = p.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const onSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = new FormData(e.currentTarget).get("q");
    go({ search: typeof value === "string" ? value.trim() : "" });
  };

  const items = result?.items ?? [];
  const total = result?.total ?? 0;
  const totalPages = result?.totalPages ?? 1;
  const start = total === 0 ? 0 : (query.page - 1) * perPage + 1;
  const end = start === 0 ? 0 : start + items.length - 1;

  const categoryOptions: FilterOption[] = categories.map((c) => ({
    label: c.name,
    value: String(c.id),
    depth: c.depth,
  }));
  const authorOptions: FilterOption[] = authors.map((a) => {
    const n = splitName(a.name);
    return {
      label: n.en,
      sub: n.km || undefined,
      value: String(a.id),
      keywords: a.name,
      lead: (
        <span
          aria-hidden
          className={css({ width: "28px", height: "28px", borderRadius: "999px", flex: "none", display: "grid", placeItems: "center", fontSize: "11px", fontWeight: 600 })}
          style={{ background: ac.fillHover, color: ac.sub }}
        >
          {initialsOf(n.en)}
        </span>
      ),
    };
  });

  const menu = (id: string) => ({
    open: openMenu === id,
    onToggle: () => setOpenMenu((m) => (m === id ? null : id)),
    onClose: () => setOpenMenu(null),
  });

  // "Filtering" = anything that narrows the list, the status included now that
  // it is a menu like the others (2026-11-11). Drives "N results · Clear all".
  const statusPicked = query.status === DEFAULT_STATUSES ? "" : query.status;
  const filtering = !!(statusPicked || query.search || query.category || query.author || query.date);
  const clearAll = () => go({ status: DEFAULT_STATUSES, search: "", category: "", author: "", date: "" });
  const dateChip = query.date ? (customRange ? fmtRange(customRange, intl) : labelOf(dateOptions, query.date)) : null;
  // The header's count only when it means "all of them" — under a filter the
  // count lives beside the filters ("N results") instead.
  const unfiltered = !filtering && query.status === DEFAULT_STATUSES;

  const COLS = 6;

  return (
    <div>
      {/* Title band: tile, title, one line; then Refresh, the section switch
          and the primary action at the right (the approved design's order). */}
      <PageHeader
        inlineSub
        title={t("articles.list.title")}
        sub={
          loading
            ? t("status.loading")
            : unfiltered
              ? t(total === 1 ? "articles.list.subCountOne" : "articles.list.subCount", { count: num(total) })
              : t("articles.list.subFound", { count: num(total) })
        }
        actions={
          <>
            {/* No postId: the list isn't one post's screen, so it wears
                whatever legacy-cache run is active (a trash fired here, or a
                save the user navigated away from). */}
            <LegacySiteChip />
            <ArticlesTabs />
            <RefreshButton fetchedAt={fetchedAt} refreshing={refreshing} onRefresh={onRefresh} />
          </>
        }
      />

      {/* The tools row: the capsule at the left, "New article" at the right
          (owner's call 2026-11-05 — the primary action sits on the line of the
          list it adds to, not in the header). When the row wraps, the button
          drops to its own line and stays at the right. */}
      <div className={css({ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "16px" })}>
      {/* One white capsule holds the tools: the status switch, search, then
          Category / Author / Date as quiet buttons that turn into blue chips
          when used, and "N results · Clear all" while filtering. As wide as
          what it holds; it wraps, rounding less, on a narrow column. */}
      <div
        className={css({
          display: "inline-flex",
          flexWrap: "wrap",
          alignItems: "center",
          columnGap: "4px",
          rowGap: "6px",
          maxWidth: "100%",
          minWidth: 0,
          padding: "6px",
          borderRadius: "26px",
        })}
        style={{ background: ac.surface, boxShadow: ac.shadowSm }}
      >
        {/* Search leads, wider (owner, 2026-11-11: first and longer; it was
            220px after the status switch). Shrinks on a narrow column. */}
        <form onSubmit={onSearchSubmit} role="search" className={css({ display: "flex", width: "360px", maxWidth: "100%", margin: "0 4px 0 0" })}>
          {/* Searches titles AND article text (fast.php's admin search) —
              hence "Search articles", not the design's "Find by title". */}
          <SearchInput placeholder={t("articles.list.search")} name="q" defaultValue={query.search} key={query.search} round />
        </form>

        <FilterMenu
          icon="filter"
          label={t("articles.list.status")}
          options={statusOptions}
          value={statusPicked}
          onSelect={(v) => go({ status: v || DEFAULT_STATUSES })}
          searchPlaceholder={t("articles.list.findStatus")}
          noMatch={t("articles.list.noStatus")}
          width={220}
          searchable={false}
          {...menu("status")}
        />

        <FilterMenu
          icon="folder"
          label={t("common.category")}
          options={categoryOptions}
          value={query.category}
          onSelect={(v) => go({ category: v })}
          searchPlaceholder={t("articles.list.findCategory")}
          noMatch={t("articles.list.noCategory")}
          width={290}
          {...menu("category")}
        />
        {authors.length > 0 ? (
          <FilterMenu
            icon="user"
            label={t("common.author")}
            options={authorOptions}
            value={query.author}
            onSelect={(v) => go({ author: v })}
            searchPlaceholder={t("articles.list.findPerson")}
            noMatch={t("articles.list.nobody")}
            {...menu("author")}
          />
        ) : null}
        <DateFilter
          presets={dateOptions}
          preset={customRange ? "" : query.date}
          range={customRange}
          chipLabel={dateChip}
          onPreset={(v) => go({ date: v })}
          onRange={(r) => go({ date: formatDateRange(r) })}
          {...menu("date")}
        />

        {filtering ? (
          <span
            className={css({ display: "inline-flex", alignItems: "center", gap: "2px", paddingLeft: "8px", marginLeft: "4px" })}
            style={{ borderLeft: `1px solid ${ac.border}` }}
          >
            <span aria-live="polite" className={css({ padding: "0 6px", fontSize: "14px", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" })} style={{ color: ac.sub }}>
              {loading ? "…" : t(total === 1 ? "articles.list.resultOne" : "articles.list.results", { count: num(total) })}
            </span>
            <Button variant="ghost" onClick={clearAll}>
              {t("articles.list.clearAll")}
            </Button>
          </span>
        ) : null}
      </div>
        <div className={css({ marginLeft: "auto", flex: "none" })}>
          <PrimaryButton label={t("action.newArticle")} href="/admin/articles/new" />
        </div>
      </div>

      <Surface>
        {/* WordPress-style, compact: every row is exactly two lines. Line one
            is the title, cut with "…" (full title on hover); line two holds
            Edit | View | Copy URL | Trash, shown on row hover or keyboard
            focus — its space is ALWAYS kept, so rows never jump. The
            thumbnail is exactly as tall as the two lines (24 + 2 + 20 = 46px).

            The ROW is not the link (a <tr> cannot be an anchor): the title
            carries it. Page turns / background refetches dim the kept rows
            instead of unmounting them into a skeleton. */}
        <div style={{ opacity: fetching && !loading ? 0.55 : 1, transition: "opacity .15s" }}>
          <Table tableClassName={css({ tableLayout: "fixed", minWidth: "960px" })}>
            <thead>
              <tr>
                <Th width="86px">
                  <span className={css({ srOnly: true })}>{t("articles.list.image")}</span>
                </Th>
                <Th>{t("common.title")}</Th>
                <Th width="210px">{t("common.category")}</Th>
                <Th width="200px">{t("common.author")}</Th>
                <Th width="140px">{t("articles.list.date")}</Th>
                <Th width="172px">{t("articles.list.status")}</Th>
              </tr>
            </thead>
            <tbody>
              {loading && !error ? (
                Array.from({ length: perPage }, (_, i) => (
                  <tr key={i} aria-busy>
                    <Td style={cellTop}>
                      <Bar w={62} h={46} r={8} />
                    </Td>
                    <Td style={cellTop}>
                      <div className={css({ display: "grid", gap: "8px", paddingTop: "5px" })}>
                        <Bar w={i % 2 ? "70%" : "52%"} h={14} />
                        <Bar w={150} h={10} />
                      </div>
                    </Td>
                    <Td style={cellTop}>
                      <div className={css({ paddingTop: "6px" })}>
                        <Bar w={130} h={12} />
                      </div>
                    </Td>
                    <Td style={cellTop}>
                      <div className={css({ display: "grid", gap: "10px", paddingTop: "6px" })}>
                        <Bar w={120} h={12} />
                        <Bar w={90} h={10} />
                      </div>
                    </Td>
                    <Td style={cellTop}>
                      <div className={css({ display: "grid", gap: "10px", paddingTop: "6px" })}>
                        <Bar w={80} h={12} />
                        <Bar w={50} h={10} />
                      </div>
                    </Td>
                    <Td style={cellTop}>
                      <Bar w={86} h={22} r={99} />
                    </Td>
                  </tr>
                ))
              ) : error ? (
                <tr>
                  <Td colSpan={COLS}>
                    <EmptyState icon="x" title={t("articles.list.loadFailed")} body={t("articles.list.loadFailedBody")} />
                  </Td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <Td colSpan={COLS}>
                    <EmptyState
                      icon="articles"
                      title={t(filtering ? "articles.list.noMatch" : "articles.list.noneFound")}
                      body={t(filtering ? "articles.list.tryOther" : "articles.list.nothingYet")}
                      action={
                        filtering ? (
                          <Button onClick={clearAll}>{t("articles.list.clearAllFilters")}</Button>
                        ) : null
                      }
                    />
                  </Td>
                </tr>
              ) : (
                items.map((a) => {
                  const author = splitName(a.authorName);
                  const scheduled = a.status === "future" && !!a.dateRaw;
                  return (
                    <Tr
                      key={a.id}
                      onMouseEnter={() => prefetchLink(a.id, a.status)}
                      onMouseLeave={cancelDwell}
                      onFocus={() => prefetchLink(a.id, a.status, true)}
                      className={css({
                        _pointerHover: { "& [data-go]": { opacity: 1 } },
                      })}
                    >
                      <Td style={cellTop}>
                        {a.thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element -- admin-only thumbnail; next/image would need remotePatterns for the S3 host
                          <img
                            src={a.thumb}
                            alt=""
                            width={62}
                            height={46}
                            loading="lazy"
                            style={{ width: 62, height: 46, objectFit: "cover", borderRadius: 8, display: "block", background: ac.surface3 }}
                          />
                        ) : (
                          <div aria-hidden style={{ width: 62, height: 46, borderRadius: 8, background: ac.skeleton }} />
                        )}
                      </Td>
                      <Td style={cellTop}>
                        <Link
                          href={`/admin/articles/${a.id}`}
                          title={a.title}
                          className={css({
                            display: "block",
                            fontSize: "14.5px",
                            fontWeight: 500,
                            lineHeight: "24px",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            transition: "color 120ms ease",
                            _pointerHover: { color: "var(--colors-admin-accent-text)" },
                          })}
                        >
                          {a.title}
                        </Link>
                        {/* Row actions, hidden until the row is hovered (real
                            pointers) or a control inside takes keyboard focus;
                            always shown on touch screens, which cannot hover.
                            The same hover starts the permalink resolve, so View
                            is a real link to the live page by the time it is
                            clicked and Copy URL is instant. */}
                        <div
                          data-go
                          className={css({
                            display: "flex",
                            alignItems: "center",
                            height: "20px",
                            marginTop: "2px",
                            whiteSpace: "nowrap",
                            opacity: 0,
                            transition: "opacity 120ms ease",
                            _focusWithin: { opacity: 1 },
                            "@media (hover: none)": { opacity: 1 },
                          })}
                        >
                          <Link href={`/admin/articles/${a.id}`} aria-label={t("articles.row.editAria", { title: a.title })} className={textButtonClass("accent")}>
                            {t("action.edit")}
                          </Link>
                          <Sep />
                          <a
                            href={linkCache[a.id] ?? viewHref(a.id, a.status)}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={t(a.status === "publish" ? "articles.row.viewAria" : "articles.row.previewAria", { title: a.title })}
                            className={textButtonClass("accent")}
                          >
                            {a.status === "publish" ? t("articles.row.view") : t("action.preview")}
                          </a>
                          <Sep />
                          <button
                            type="button"
                            disabled={copyingId !== null && copyingId !== a.id}
                            onClick={(e) => void copyUrl(e, a.id, a.status)}
                            aria-label={t("articles.row.copyAria", { title: a.title })}
                            className={textButtonClass("accent")}
                          >
                            {copiedId === a.id ? t("articles.row.copied") : copyingId === a.id ? t("articles.row.copying") : t("articles.row.copy")}
                          </button>
                          <Sep />
                          <DeleteButton
                            look="text"
                            label={t("articles.row.trash")}
                            armedLabel={t("articles.row.trashArmed")}
                            busyLabel={t("articles.row.trashing")}
                            busy={trashingId === a.id}
                            disabled={trashingId !== null && trashingId !== a.id}
                            onConfirm={() => void doTrash({ id: a.id, title: a.title, status: a.status, slug: a.slug })}
                          />
                        </div>
                      </Td>
                      <Td style={cellTop}>
                        <span
                          title={a.categoryNames.join(", ")}
                          className={css({ display: "block", fontSize: "13px", lineHeight: "23px", lineClamp: 2 })}
                          style={{ color: ac.sub }}
                        >
                          {a.categoryNames.join(", ")}
                        </span>
                      </Td>
                      <Td style={cellTop}>
                        <div title={a.authorName} className={css({ fontSize: "13.5px", fontWeight: 500, lineHeight: "24px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>
                          {author.en}
                        </div>
                        <div className={css({ fontSize: "12px", lineHeight: "20px", marginTop: "2px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })} style={{ color: ac.muted }}>
                          {author.km}
                        </div>
                      </Td>
                      <Td style={cellTop}>
                        <div className={css({ fontSize: "13.5px", lineHeight: "24px", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" })}>
                          {siteDay(locale, a.dateRaw) || a.date}
                        </div>
                        {/* A scheduled row is ABOUT its moment, so its time
                            rides under the day (owner's call, 2026-09-16);
                            every other row says how long ago. */}
                        <div className={css({ fontSize: "12px", lineHeight: "20px", marginTop: "2px", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" })} style={{ color: ac.muted }}>
                          {scheduled ? `${siteRelative(t, a.dateRaw)} · ${siteTime(locale, a.dateRaw)}` : siteRelative(t, a.dateRaw)}
                        </div>
                      </Td>
                      <Td style={cellTop}>
                        <div style={{ paddingTop: 1 }}>
                          {missedSchedule(a.status, a.dateRaw) ? (
                            <Badge tone="warn" icon="clock">
                              {t("articles.list.missedSchedule")}
                            </Badge>
                          ) : (
                            <StatusPill status={statusDisplay(a.status)} label={statusLabel(t, statusDisplay(a.status))} />
                          )}
                        </div>
                      </Td>
                    </Tr>
                  );
                })
              )}
            </tbody>
          </Table>
          {/* Bar's pulse animation is driven by these keyframes. */}
          <SkeletonKeyframes />
        </div>

        <TableFooter>
          <span>
            {loading ? (
              <Bar w={140} h={13} />
            ) : total === 0 ? (
              t("articles.list.noResults")
            ) : (
              t("articles.list.showing", { start: num(start), end: num(end), total: num(total) })
            )}
          </span>
          <span className={css({ display: "inline-flex", alignItems: "center", gap: "4px" })}>
            <IconButton name="chevronLeft" label={t("articles.list.prevPage")} size="sm" disabled={query.page <= 1} onClick={() => go({ page: query.page - 1 })} />
            <span className={css({ padding: "0 6px" })} style={{ color: ac.sub }}>
              {t("articles.list.pageOf", { page: num(query.page), pages: num(Math.max(1, totalPages)) })}
            </span>
            <IconButton name="chevronRight" label={t("articles.list.nextPage")} size="sm" disabled={query.page >= totalPages} onClick={() => go({ page: query.page + 1 })} />
          </span>
        </TableFooter>
      </Surface>

      {trashError ? <Toast onDismiss={() => setTrashError(null)}>{trashError}</Toast> : null}
    </div>
  );
}

/** Every cell starts at the top, so the two lines of each column line up
 *  across the row. */
const cellTop: React.CSSProperties = { verticalAlign: "top" };

/** The "|" between row actions. */
function Sep() {
  return (
    <span aria-hidden className={css({ padding: "0 6px", fontSize: "13px" })} style={{ color: ac.border }}>
      |
    </span>
  );
}
