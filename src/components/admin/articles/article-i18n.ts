// Language helpers shared by the Articles and SEO screens (2026-11-12, the
// dashboard's English / Khmer switch). English keeps the exact wording and
// date shapes site-time.ts has always produced; Khmer dates are built by hand
// in km-date.ts (ថ្ងៃ / ទី / ខែ / ឆ្នាំ, 0-9 digits, owner 2026-11-13), never the
// browser's Intl, which may have no Khmer date data. Client-safe, no hooks: callers pass `t` and
// the locale from useI18n().

import type { Locale, Translate } from "@/lib/i18n";
import type { Status } from "../tokens";
import { formatSiteDateLong, formatSiteDay, formatSiteTime, MONTHS_LONG, parseSiteDate, siteDaysAgo } from "@/lib/admin/site-time";
import { kmDate, kmMonth } from "@/lib/i18n/km-date";

/** A status pill's words, in the approved glossary. `Pending` reads
 *  "In review" (the list's wording since 2026-11-05) unless `bare` asks for
 *  the plain English "Pending" the editor's top bar and the SEO list show;
 *  Khmer says រង់ចាំពិនិត្យ either way. */
export function statusLabel(t: Translate, s: Status, bare = false): string {
  return s === "Published"
    ? t("status.published")
    : s === "Scheduled"
      ? t("status.scheduled")
      : s === "Pending"
        ? bare
          ? t("articles.status.pending")
          : t("status.pending")
        : s === "Private"
          ? t("status.private")
          : t("status.draft");
}

/** The site-local wall clock as a UTC Date, so Intl prints exactly those
 *  digits (formatting it in UTC never shifts it). */
function wallClock(iso: string): Date | null {
  const p = parseSiteDate(iso);
  return p ? new Date(Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)) : null;
}

const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("km-KH", { timeZone: "UTC", ...opts }).format(d);

/** "5 Nov 2026" / "ទី5 ខែវិច្ឆិកា ឆ្នាំ2026". */
export function siteDay(locale: Locale, iso: string): string {
  if (locale === "en") return formatSiteDay(iso);
  const p = parseSiteDate(iso);
  return p ? kmDate(p.year, p.month, p.day, { year: true }) : "";
}

/** "1:00 pm", or the Khmer clock. */
export function siteTime(locale: Locale, iso: string): string {
  if (locale === "en") return formatSiteTime(iso);
  const d = wallClock(iso);
  return d ? fmt(d, { hour: "numeric", minute: "2-digit" }) : "";
}

/** "16 Sep 2026, 1:00 pm", or "ទី16 ខែកញ្ញា ឆ្នាំ2026 1:00 PM". */
export function siteDateLong(locale: Locale, iso: string): string {
  if (locale === "en") return formatSiteDateLong(iso);
  const p = parseSiteDate(iso);
  return p ? `${kmDate(p.year, p.month, p.day, { year: true })} ${siteTime(locale, iso)}` : iso;
}

/** "Today" / "Yesterday" / "3 days ago" … on the site's clock — the same
 *  steps as siteRelativeDay, worded through the phrasebook. */
export function siteRelative(t: Translate, iso: string): string {
  const d = siteDaysAgo(iso);
  if (d === null) return "";
  if (d === 0) return t("time.today");
  if (d === 1) return t("time.yesterday");
  if (d === -1) return t("articles.rel.tomorrow");
  if (d < 0) return t("articles.rel.inDays", { count: -d });
  if (d < 30) return t("articles.rel.daysAgo", { count: d });
  const months = Math.round(d / 30.44);
  if (months < 12) return months <= 1 ? t("articles.rel.monthAgo") : t("articles.rel.monthsAgo", { count: months });
  const years = Math.round(d / 365.25);
  return years <= 1 ? t("articles.rel.yearAgo") : t("articles.rel.yearsAgo", { count: years });
}

/** January..December in the reader's language (the date picker's months). */
export function monthNames(locale: Locale): string[] {
  if (locale === "en") return MONTHS_LONG;
  return MONTHS_LONG.map((_, i) => kmMonth(i + 1));
}

/** "{count} story" / "{count} stories" — Khmer has one form. */
export function storiesLabel(t: Translate, n: number, intl: string): string {
  const count = n.toLocaleString(intl);
  return n === 1 ? t("articles.count.story", { count }) : t("articles.count.stories", { count });
}

/** WordPress display names here are often "Khmer | English" (measured on the
 *  live author list 2026-11-05); others are English only. English leads, the
 *  Khmer rides under it — "" when there is none. */
export function splitName(name: string): { en: string; km: string } {
  const i = name.indexOf("|");
  if (i < 0) return { en: name.trim(), km: "" };
  return { en: name.slice(i + 1).trim(), km: name.slice(0, i).trim() };
}
