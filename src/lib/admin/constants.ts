// Client-safe admin constants — NO server imports (next/headers etc.), so both
// the server data layer and Client Components can import the values here.

/** Statuses the article list shows by default (skips private/trash).
 *
 *  `future` is IN, and was missing: MEASURED 2026-08-11, a post scheduled from
 *  wp-admin appeared under `?status=future` but was absent from this list
 *  entirely, so a scheduled article was invisible in the tool that is supposed
 *  to be the newsroom's view of its own queue. WordPress's own WP-Cron
 *  publishes them (re-enabled on all three sites 2026-09-15/16, S56); this
 *  app only shows what is queued. */
export const DEFAULT_STATUSES = "publish,future,draft,pending";

/** The WordPress menu behind the public site's program-icon strip
 *  (មាតិកាឌីជីថល). Its SLUG, not its id — ids differ between environments.
 *  Lives here rather than in lib/admin/menus.ts because the Menus screen is a
 *  Client Component: value-importing it from that module would pull adminFetch
 *  (and next/headers with it) into the browser bundle. */
// EDUCATION: the strip is `secondary-nav-v3-menu` on this WordPress (the live
// homepage's #menu-secondary-nav-v3-menu, the one menu whose items carry
// icons; measured 2026-11-13). The clone had kept infotainment's slug, which
// this site doesn't have, so the Menus screen found nothing.
export const PROGRAM_ICON_MENU = "secondary-nav-v3-menu";

/** The post type a program IS (its movie post; the companion tv_show is only
 *  an episode container). A strip item tied to a program is a WordPress
 *  `post_type` menu item with this as its `object` and the movie's id as its
 *  `object_id`, the same thing wp-admin's Menus screen makes when a program
 *  is added from its "Movies" box. */
export const PROGRAM_POST_TYPE = "movie";

/** Windows the dashboard's range control offers, and the ceiling on what the
 *  fast path will aggregate. A 365-day roll-up of WordPress Popular Posts'
 *  summary table measured 57 SECONDS live (30 and 90 days are fine), so this
 *  list is a measurement, not a preference.
 *
 *  Here rather than in lib/admin/dashboard.ts for the same reason as
 *  PROGRAM_ICON_MENU above: DashboardScreen is a Client Component, and
 *  value-importing these from that module would pull adminFetch — and
 *  next/headers with it — into the browser bundle. (Types may still be
 *  imported from there; `import type` is erased.) */
export const DASH_RANGES = [7, 30, 90] as const;
export type DashRange = (typeof DASH_RANGES)[number];

/** A custom chart window (fast-api 1.8.0): site-local Y-m-d, INCLUSIVE both
 *  ends. The plugin clamps `to` at today. Up to fast-api 1.11 it also clamped
 *  the span to 90 days (the 57-second measurement that pinned DASH_RANGES);
 *  from 1.12.0 a window past 90 days reads the plugin's daily-views book, so
 *  any span back to the first recorded view works, and the ranked lists
 *  beside the charts cover its last 90 days (`rankFrom`). */
export type DashCustomRange = DateRange;

/** What the dashboard's range control can hold: a preset or a custom window. */
export type DashRangeSpec = DashRange | DashCustomRange;

export function isCustomRange(r: DashRangeSpec): r is DashCustomRange {
  return typeof r !== "number";
}

/** Y-m-d, the only shape the BFF forwards to the plugin. */
export const DASH_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function clampRange(raw: unknown): DashRange {
  const n = Number(raw);
  return (DASH_RANGES as readonly number[]).includes(n) ? (n as DashRange) : 30;
}

/** A date window, site-local Y-m-d, INCLUSIVE both ends. The dashboard's
 *  custom chart window and the Articles list's custom filter are both this. */
export interface DateRange {
  from: string;
  to: string;
}

/** How the Articles list carries a custom window in the URL:
 *  `date=YYYY-MM-DD..YYYY-MM-DD`. ONE value, so the chip, the query key and
 *  `go()` treat it exactly like a preset ("7d") and nothing else changes. */
const DATE_RANGE_SEP = "..";

/** "2026-08-01..2026-09-08" -> { from, to }; null for a preset or garbage.
 *  A backwards pair is refused rather than swapped: the URL is hand-editable,
 *  and silently querying a window nobody asked for is the dashboard's rule
 *  too (ams_fast_custom_range). */
export function parseDateRange(raw: string): DateRange | null {
  const i = raw.indexOf(DATE_RANGE_SEP);
  if (i < 0) return null;
  const from = raw.slice(0, i);
  const to = raw.slice(i + DATE_RANGE_SEP.length);
  if (!DASH_DATE_RE.test(from) || !DASH_DATE_RE.test(to) || from > to) return null;
  return { from, to };
}

export function formatDateRange(r: DateRange): string {
  return `${r.from}${DATE_RANGE_SEP}${r.to}`;
}

/** The Tags screen's order: most used first (the default), A–Z, or least used
 *  first — where unused tags (count 0) collect, which is the clean-up view.
 *  Client-safe here (lib/admin/tags.ts is server-side). */
export type TagSort = "used" | "name" | "least";

export const TAG_SORTS: TagSort[] = ["used", "name", "least"];
