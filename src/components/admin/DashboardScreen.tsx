"use client";

// The newsroom's morning screen. Owner's rework of 2026-11-10 on top of the
// approved 2026-11-05 design:
//
//   header   — the gradient tile, "Good morning, <name>", today's date
//   strip    — one slim card, four numbers split by hairlines: today first
//              (pageviews, published), then the calendar week Mon–Sun (same
//              two, each with a Mon–Sun mini row that fills up as the week
//              goes). No "vs before" chips: the owner removed them because a
//              red arrow under a writer's output only discourages.
//   ARTICLES — the article chart (article views + stories bars, own period
//              switch) beside "Published this week"; then Top stories (the
//              chart's period) and Trending now (24 hours).
//   PROGRAMS — the program chart (program views, own period switch) beside
//              Most watched (the same period).
//
// Each chart carries the period's total above it, and a click on a day opens
// that day's breakdown (fast-api 1.10.0 `dash-day`). Ranked rows show a
// thumbnail (featured image / poster) where the share bar used to be.
//
// The two sections never mix: the article chart counts articles only
// (fast-api 1.9.0 `articleViews`) and the program chart counts programs only.
// The strip's pageviews stay whole-site, and say so.
//
// Cut by the owner, do not bring back: "Needs you" (review queue + drafts —
// nobody used it) and "Right now" (most read this hour — confused with
// Trending now). Earlier cuts: Who's publishing and Recent activity (S31+).
// The payload still carries queue / authors / recent / today.topHour.
//
// Scope is `edit_others_posts`, decided server-side: an editor sees the
// newsroom, an author sees their own work, and the labels say which.

import Link from "next/link";
import { useMemo, useState } from "react";
import { css, cx } from "@/styled-system/css";
import { ac } from "./tokens";
import { Icon } from "./icons";
import { TimeOfDayIcon } from "./TimeOfDayIcon";
import {
  PageHeader,
  Surface,
  IconTile,
  GroupHeading,
  segButton,
  segOnStyle,
  segTrack,
  type TileTone,
  textButtonClass,
} from "./ui";
import type { IconName } from "./icons";
import { DateRangeControl } from "./DateRangePopover";
import { bucketSeries, chartUnit, type ChartUnit } from "@/lib/admin/chart-buckets";
import { Bar, SkeletonKeyframes } from "./Skeleton";
import RefreshButton from "./RefreshButton";
import { SegThumb } from "./SegThumb";
import { TrendPanel, useDashCalendar, type DashCalendar } from "./charts";
import { kmDate } from "@/lib/i18n/km-date";
import { useI18n, useT } from "./i18n";
import type { Translate } from "@/lib/i18n";
import Dialog from "./Dialog";
import {
  useDashboard,
  useDayBreakdown,
  useProgramStats,
  useScreenRefresh,
  adminKeys,
} from "@/lib/admin/queries";
import { formatSiteTime, siteDaysAgo, siteNowIso, siteWeekBounds } from "@/lib/admin/site-time";
// Values from constants (client-safe); the data SHAPES stay type-only imports.
import {
  DASH_RANGES,
  isCustomRange,
  type DashRange,
  type DashRangeSpec,
  type DateRange,
} from "@/lib/admin/constants";
import type { DashPoint, HourPoint, TopPost, WeekStory } from "@/lib/admin/dashboard";
import type { ProgramRank } from "@/lib/admin/dashboard-programs";
import type { DayKind } from "@/lib/admin/dashboard-day";

/** "2026-11-10" -> { wd: "Tue", day: 10, mon: "Nov", dow: 2 } in the
 *  reader's language (charts.tsx useDashCalendar). Pure calendar maths on a
 *  UTC date, so the reader's own timezone never shifts the day. */
function ymdParts(ymd: string, cal: DashCalendar) {
  const [y, m, d] = ymd.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { wd: cal.wd[dow], dow, day: d, mon: cal.mon[m - 1] };
}

/** "Tue 10 Nov" */
function shortDay(ymd: string, cal: DashCalendar): string {
  const p = ymdParts(ymd, cal);
  return `${p.wd} ${cal.dn(p.day)} ${p.mon}`;
}

/** "Mon 9 – Sun 15 Nov", or "Mon 30 Nov – Sun 6 Dec" across a month. */
function weekLabel(from: string, to: string, cal: DashCalendar): string {
  const a = ymdParts(from, cal);
  const b = ymdParts(to, cal);
  return a.mon === b.mon ? `${a.wd} ${cal.dn(a.day)} – ${b.wd} ${cal.dn(b.day)} ${b.mon}` : `${shortDay(from, cal)} – ${shortDay(to, cal)}`;
}

/** "18 Jul" — DateRangePopover's fmtDay, in the reader's language. */
function fmtDay(ymd: string, cal: DashCalendar): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  return m ? `${cal.dn(m[3])} ${cal.mon[Number(m[2]) - 1]}` : ymd;
}

/** "1 Aug – 8 Sep" / "1 Aug – 8 Sep 2025" / "20 Dec 2025 – 8 Jan 2026" —
 *  DateRangePopover's fmtRange, in the reader's language. */
function fmtRange(r: DateRange, cal: DashCalendar): string {
  const year = (s: string) => s.slice(0, 4);
  const thisYear = String(new Date().getFullYear());
  if (year(r.from) === year(r.to)) {
    const tail = year(r.to) === thisYear ? "" : ` ${cal.yr(year(r.to))}`;
    return `${fmtDay(r.from, cal)} – ${fmtDay(r.to, cal)}${tail}`;
  }
  return `${fmtDay(r.from, cal)} ${cal.yr(year(r.from))} – ${fmtDay(r.to, cal)} ${cal.yr(year(r.to))}`;
}

/** "1:00 pm" in English; the 24-hour "13:00" in Khmer. */
function rowTime(iso: string, cal: DashCalendar): string {
  if (!cal.km) return formatSiteTime(iso);
  const m = /T(\d{2}):(\d{2})/.exec(iso);
  return m ? `${m[1]}:${m[2]}` : "";
}

/** "published today" / "published 18 days ago" — the ranked rows' age, worded
 *  so it cannot be mistaken for the window the views were counted in. Same
 *  steps as site-time's siteRelativeDay. */
function publishedAgo(iso: string, t: Translate): string {
  const d = siteDaysAgo(iso);
  if (d === null) return "";
  if (d === 0) return t("dash.pubToday");
  if (d === 1) return t("dash.pubYesterday");
  if (d === -1) return t("dash.pubTomorrow");
  if (d < 0) return t("dash.pubInDays", { n: -d });
  if (d < 30) return t("dash.pubDaysAgo", { n: d });
  const months = Math.round(d / 30.44);
  if (months < 12) return months <= 1 ? t("dash.pubMonthAgo") : t("dash.pubMonthsAgo", { n: months });
  const years = Math.round(d / 365.25);
  return years <= 1 ? t("dash.pubYearAgo") : t("dash.pubYearsAgo", { n: years });
}

/** "Khmer | English" display names lead with the English part in tight
 *  spaces (ranked-row meta); a name without "|" is used as is. */
function englishName(name: string): string {
  const i = name.indexOf("|");
  return i < 0 ? name.trim() : name.slice(i + 1).trim();
}

/** The greeting follows the SITE's clock, like every date on this screen.
 *  `kh` is the same greeting in Khmer, shown in Khmer mode only, in the
 *  logo's red -> plum (owner's pick "C" off a preview, 2026-11-11; English
 *  mode stopped showing it 2026-11-12). */
function greeting(): { en: string; kh: string } {
  const h = Number(siteNowIso().slice(11, 13));
  return h < 12
    ? { en: "Good morning", kh: "អរុណសួស្តី" }
    : h < 18
      ? { en: "Good afternoon", kh: "ទិវាសួស្តី" }
      : { en: "Good evening", kh: "សាយណ្ហសួស្តី" };
}

/** Minutes since midnight on the site's clock (for TimeOfDayIcon). */
function siteMinutes(): number {
  const iso = siteNowIso();
  return Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16));
}

const khmerGreeting = css({
  fontWeight: 700,
  letterSpacing: 0,
  marginRight: "0.28em",
  // The gradient is painted only inside the span's box, and Khmer marks
  // above and below the line (the subscript ត in ស្តី) reach past it, so they
  // came out invisible (owner, 2026-11-11). Vertical padding on an inline
  // span widens the painted area without moving the line.
  paddingBlock: "0.25em",
  color: "transparent",
  backgroundClip: "text",
});

function rangeText(range: DashRangeSpec, cal: DashCalendar, t: Translate): string {
  return isCustomRange(range) ? fmtRange(range, cal) : t("dash.lastNDays", { n: range });
}

/** What a chart draws from a daily series (fast-api 1.12.0 long windows):
 *  days the daily-views book has not reached yet (before `pendingBefore`)
 *  are left out rather than drawn as zero traffic, and a long window is
 *  grouped into weeks or months (chart-buckets.ts). `ready` is the daily
 *  series that is actually shown, for the totals. */
function chartView(series: DashPoint[], pendingBefore: string | null) {
  const ready = pendingBefore ? series.filter((p) => p.d >= pendingBefore) : series;
  const unit = chartUnit(ready.length);
  return { ready, unit, points: bucketSeries(ready, unit) };
}

/** "Daily" / "Weekly" / "Monthly", for the chart cards' subtitles. */
function unitAdj(unit: ChartUnit, t: Translate): string {
  return t(`dash.unit.${unit}`);
}

/** The note under a chart whose window reaches past the book (see chartView). */
function PendingNote({ before }: { before: string }) {
  const t = useT();
  const cal = useDashCalendar();
  return (
    <div className={css({ fontSize: "12.5px", marginTop: "8px" })} style={{ color: ac.muted }}>
      {t("dash.pendingNote", { date: `${fmtDay(before, cal)} ${cal.yr(before.slice(0, 4))}` })}
    </div>
  );
}

/** A ranked card's subtitle. Past 90 days the list covers only the window's
 *  last 90 days (fast-api 1.12.0 `rankFrom`), and says so. */
function rankText(
  lead: string,
  range: DashRangeSpec,
  rankFrom: string | null | undefined,
  cal: DashCalendar,
  t: Translate,
): string {
  if (rankFrom && isCustomRange(range)) {
    return `${lead} · ${t("dash.rankLast90", { range: fmtRange({ from: rankFrom, to: range.to }, cal) })}`;
  }
  return `${lead} · ${rangeText(range, cal, t)}`;
}

const rowLink = css({
  display: "flex",
  alignItems: "flex-start",
  gap: "12px",
  padding: "12px",
  borderRadius: "12px",
  transition: "background-color 150ms ease",
  _pointerHover: { background: "var(--colors-admin-fill)" },
  _focusVisible: {
    outline: "2px solid var(--colors-admin-focus)",
    outlineOffset: "2px",
  },
});

/** A chart (2fr) beside a list (1fr); stacked under 1180px. */
const bentoGrid = css({
  display: "grid",
  gridTemplateColumns: "minmax(0, 2fr) minmax(320px, 1fr)",
  gap: "16px",
  alignItems: "stretch",
  "@media (max-width: 1180px)": {
    gridTemplateColumns: "minmax(0, 1fr)",
  },
});

export default function DashboardScreen({ firstName }: { firstName: string }) {
  const [range, setRange] = useState<DashRangeSpec>(30);
  const [programRange, setProgramRange] = useState<DashRangeSpec>(30);
  const dashboard = useDashboard(range);
  const programs = useProgramStats(programRange);
  const [picked, setPicked] = useState<{ d: string; kind: DayKind } | null>(null);
  const { refreshing, refresh } = useScreenRefresh("dashboard", [
    adminKeys.dashboardRoot,
  ]);
  const { t, locale, intl } = useI18n();
  const cal = useDashCalendar();

  const dateFormat = useMemo(
    () =>
      new Intl.DateTimeFormat(intl, {
        timeZone: "Asia/Phnom_Penh",
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      }),
    [intl],
  );
  // Formal Khmer with Khmer digits (owner, 2026-11-13):
  // "ថ្ងៃសុក្រ ទី១៣ ខែវិច្ឆិកា ឆ្នាំ២០២៦".
  const dateLabel = (() => {
    if (locale !== "km") return dateFormat.format(new Date());
    const [y, m, d] = siteNowIso().slice(0, 10).split("-").map(Number);
    return kmDate(y, m, d, { weekday: true, year: true, khmerDigits: true });
  })();

  const hello = greeting();

  const data = dashboard.data;
  const loading = dashboard.isPending;
  // keepPreviousData: true only while a period flip is in flight — only the
  // period-driven views (chart, Top stories) dim.
  const stale = dashboard.isPlaceholderData;

  const today = data?.today ?? null;
  const week = data?.week ?? null;
  // Optimistic while loading, so the labels don't flip once data lands.
  const newsroom = data ? data.scope === "all" : true;
  const todayIso = siteNowIso().slice(0, 10);
  // The label is worked out here so it shows while loading; the plugin's own
  // bounds win once they arrive (they are the ones the numbers used).
  const weekBounds = week ?? siteWeekBounds();
  const articlesOnly = data ? data.viewsScope === "articles" : true;

  const prog = programs.data;
  const progLoading = programs.isPending;
  const progStale = programs.isPlaceholderData;

  const artView = data?.series ? chartView(data.series, data.pendingBefore) : null;
  const progView = prog?.available ? chartView(prog.series, prog.pendingBefore) : null;
  // The date picker's floor: the oldest day WordPress has a view for.
  const viewsSince = data?.viewsSince ?? prog?.viewsSince ?? undefined;

  return (
    <div>
      <PageHeader
        title={
          <>
            {/* English mode: the English greeting only (owner, 2026-11-12:
                the Khmer greeting in front was dropped). Khmer mode: the
                Khmer greeting in the logo's red -> plum, then the name. */}
            {locale === "km" ? (
              <>
                <span
                  lang="km"
                  className={khmerGreeting}
                  style={{
                    backgroundImage: "linear-gradient(90deg, var(--colors-admin-mark-from), var(--colors-admin-mark-to))",
                    WebkitBackgroundClip: "text",
                  }}
                >
                  {hello.kh}
                </span>
                {firstName}
              </>
            ) : (
              `${hello.en}, ${firstName}`
            )}
          </>
        }
        // The date above the greeting, no "Here is how the site is doing."
        // (owner, 2026-11-11).
        eyebrow={
          // The time-of-day icon right after the date (owner, 2026-11-11).
          <span className={css({ display: "inline-flex", alignItems: "center", gap: "8px" })}>
            {dateLabel}
            <TimeOfDayIcon minutes={siteMinutes()} />
          </span>
        }
        // Refresh only: the "New article" button was removed from the
        // dashboard (owner, 2026-11-10); it lives on the Articles page.
        actions={
          <RefreshButton
            fetchedAt={data?.fetchedAt}
            refreshing={refreshing}
            onRefresh={refresh}
          />
        }
      />

      <div
        className={css({
          display: "flex",
          flexDirection: "column",
          gap: "20px",
        })}
      >
        {dashboard.isError ? (
          <div
            className={css({
              padding: "14px 18px",
              borderRadius: "16px",
              fontSize: "14px",
            })}
            style={{ background: ac.dangerTint, color: ac.danger }}
          >
            {t("dash.loadError")}
          </div>
        ) : null}

        {/* ===== the strip: today first, then the week ===== */}
        <Surface
          className={css({
            display: "grid",
            gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
            "& > div + div": {
              borderLeft: "1px solid var(--colors-admin-row-line)",
            },
            // Two by two on a narrow column: the third cell starts a row.
            "@media (max-width: 900px)": {
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              "& > div:nth-child(3)": { borderLeft: 0 },
              "& > div:nth-child(n+3)": {
                borderTop: "1px solid var(--colors-admin-row-line)",
              },
            },
          })}
        >
          <Stat
            label={t("dash.pageviewsToday")}
            when={shortDay(todayIso, cal)}
            value={today?.views ?? null}
            loading={loading}
            unavailable={t("dash.needsFast", { v: "1.8.0" })}
            foot={t(today?.views === 1 ? "dash.view" : "dash.views")}
            extra={today?.hours && today.views !== null ? <HourBars hours={today.hours} field="views" /> : null}
          />
          <Stat
            label={t(newsroom ? "dash.publishedToday" : "dash.youPublishedToday")}
            when={shortDay(todayIso, cal)}
            value={today ? today.posts : null}
            loading={loading}
            unavailable={t("dash.needsFast", { v: "1.8.0" })}
            foot={today ? t(today.posts === 1 ? "dash.article" : "dash.articles") : ""}
            extra={today?.hours ? <HourBars hours={today.hours} field="posts" /> : null}
          />
          <Stat
            label={t("dash.pageviewsThisWeek")}
            when={weekLabel(weekBounds.from, weekBounds.to, cal)}
            value={week?.views ?? null}
            loading={loading}
            unavailable={week ? t("dash.needsFastPath") : t("dash.needsFast", { v: "1.9.0" })}
            foot={t(week?.views === 1 ? "dash.view" : "dash.views")}
            extra={week?.days && week.views !== null ? <WeekBars days={week.days} field="views" todayIso={todayIso} /> : null}
          />
          <Stat
            label={t(newsroom ? "dash.articlesPublishedThisWeek" : "dash.youPublishedThisWeek")}
            when={weekLabel(weekBounds.from, weekBounds.to, cal)}
            value={week ? week.posts : null}
            loading={loading}
            unavailable={t("dash.needsFast", { v: "1.9.0" })}
            foot={week ? t(week.posts === 1 ? "dash.article" : "dash.articles") : ""}
            extra={week?.days ? <WeekBars days={week.days} field="posts" todayIso={todayIso} /> : null}
          />
        </Surface>

        {/* ===================== ARTICLES =====================
            No "Articles" / "Programs" headings since 2026-11-10 (owner): every
            card title already names its subject. No extra space either: the
            cards keep the column's even 20px gap all the way down. */}
        <div className={bentoGrid}>
          <Surface className={chartCard}>
            <ChartHead
              title={t(articlesOnly ? "dash.articleInsights" : "dash.siteInsights")}
              icon="articles"
              sub={t(articlesOnly ? "dash.subArticles" : "dash.subSite", { unit: unitAdj(artView?.unit ?? "day", t) })}
              range={range}
              onRange={setRange}
              todayIso={todayIso}
              min={viewsSince}
            />
            <div
              style={{ opacity: stale ? 0.55 : 1, transition: "opacity .15s" }}
            >
              {loading ? (
                <Bar w="100%" h={330} r={12} />
              ) : !data?.series || !artView ? (
                <Quiet text={t("dash.noTrend")} />
              ) : artView.ready.length === 0 ? (
                <Quiet text={t("dash.addingUp")} />
              ) : (
                <>
                  <TotalLine
                    items={[
                      ...(data.hasViews
                        ? [{ value: sum(artView.ready, "views"), label: t(articlesOnly ? "dash.lcArticleViews" : "dash.lcPageviews") }]
                        : []),
                      { value: sum(artView.ready, "posts"), label: t("dash.articlesPublished"), one: t("dash.articlePublished") },
                    ]}
                    period={rangeText(range, cal, t)}
                  />
                  <TrendPanel
                    series={artView.points}
                    unit={artView.unit}
                    hasViews={data.hasViews}
                    todayIso={todayIso}
                    viewsLabel={t(articlesOnly ? "dash.articleViews" : "stat.pageviews")}
                    // A day opens its breakdown; a week or month zooms in.
                    onPick={(d, to) => (artView.unit === "day" ? setPicked({ d, kind: "articles" }) : setRange({ from: d, to }))}
                  />
                  {data.pendingBefore ? <PendingNote before={data.pendingBefore} /> : null}
                  {!data.hasViews ? (
                    <div
                      className={css({ fontSize: "12.5px", marginTop: "8px" })}
                      style={{ color: ac.muted }}
                    >
                      {t("dash.noViewsTable")}
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </Surface>

          <WeekCard
            loading={loading}
            stories={week ? week.stories : null}
            count={week ? week.posts : null}
            weekText={weekLabel(weekBounds.from, weekBounds.to, cal)}
            newsroom={newsroom}
          />
        </div>

        {/* Top stories follows the article chart's period; Trending now is a
          fixed 24-hour window (momentum, not standing). They may overlap. */}
        <div
          className={css({
            display: "grid",
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gap: "16px",
            "@media (max-width: 1180px)": {
              gridTemplateColumns: "minmax(0, 1fr)",
            },
          })}
        >
          <RankCard
            icon="barChart"
            tone="neutral"
            title={t("stat.topStories")}
            sub={rankText(t("dash.mostRead"), range, data?.rankFrom, cal, t)}
            rows={data ? data.top.map((a) => articleRow(a, t)) : null}
            loading={loading}
            dim={stale}
          />
          <RankCard
            icon="trendingUp"
            tone="neutral"
            title={t("stat.trending")}
            sub={`${t("dash.mostRead")} · ${t("dash.last24h")}`}
            rows={data ? data.trending.map((a) => articleRow(a, t)) : null}
            loading={loading}
          />
        </div>

        {/* ===================== PROGRAMS ===================== */}
        <div className={bentoGrid}>
          <Surface className={chartCard}>
            <ChartHead
              title={t("dash.programInsights")}
              icon="programs"
              sub={t("dash.subPrograms", { unit: unitAdj(progView?.unit ?? "day", t) })}
              range={programRange}
              onRange={setProgramRange}
              todayIso={todayIso}
              min={viewsSince}
            />
            <div
              style={{ opacity: progStale ? 0.55 : 1, transition: "opacity .15s" }}
            >
              {progLoading ? (
                // 78px under the article chart's 330, like the chart itself
                // (plotHeight 196), so the card doesn't jump when data lands.
                <Bar w="100%" h={252} r={12} />
              ) : programs.isError ? (
                <Quiet text={t("dash.progLoadError")} />
              ) : !prog?.available ? (
                <Quiet text={unavailableText(prog?.reason, t)} />
              ) : !prog.hasViews ? (
                <Quiet text={t("dash.noViewsTableShort")} />
              ) : !progView || progView.ready.length === 0 ? (
                <Quiet text={t("dash.addingUp")} />
              ) : (
                <>
                  <TotalLine
                    items={[
                      {
                        // The plugin's total counts pending days as 0, the
                        // same as leaving them out, so it stays right.
                        value: prog.total ?? sum(progView.ready, "views"),
                        label: t("dash.lcProgramViews"),
                      },
                    ]}
                    period={rangeText(programRange, cal, t)}
                  />
                  <TrendPanel
                    series={progView.points}
                    unit={progView.unit}
                    hasViews
                    todayIso={todayIso}
                    viewsLabel={t("dash.programViews")}
                    bars={false}
                    // Shorter than the article chart (274px -> 196px, owner's
                    // pick "C", 2026-11-11): the card then ends level with
                    // Most watched's five rows instead of leaving a gap under
                    // them.
                    plotHeight={196}
                    onPick={(d, to) =>
                      progView.unit === "day" ? setPicked({ d, kind: "programs" }) : setProgramRange({ from: d, to })
                    }
                  />
                  {prog.pendingBefore ? <PendingNote before={prog.pendingBefore} /> : null}
                </>
              )}
            </div>
          </Surface>

          <RankCard
            icon="programs"
            tone="neutral"
            title={t("dash.mostWatched")}
            sub={rankText(t("common.programs"), programRange, prog?.rankFrom, cal, t)}
            rows={prog?.available ? prog.top.map(programRow) : null}
            loading={progLoading}
            dim={progStale}
            empty={
              prog && !prog.available
                ? prog.reason === "unknown_resource"
                  ? t("dash.needsFastSentence", { v: "1.9.0" })
                  : t("dash.couldntLoad")
                : t("dash.noProgramViewsPeriod")
            }
          />
        </div>
      </div>
      {picked ? (
        <DayDialog
          d={picked.d}
          kind={picked.kind}
          point={
            (picked.kind === "articles" ? data?.series : prog?.series)?.find((p) => p.d === picked.d) ?? null
          }
          articlesOnly={articlesOnly}
          hasViews={picked.kind === "articles" ? !!data?.hasViews : !!prog?.hasViews}
          onClose={() => setPicked(null)}
        />
      ) : null}
      <SkeletonKeyframes />
    </div>
  );
}

/** Why the program chart is empty, in words — only an old plugin earns the
 *  "needs fast-api" message; anything else is a failed load. */
function unavailableText(reason: string | undefined, t: Translate): string {
  if (reason === "unknown_resource") return t("dash.progNeedsFast");
  if (reason === "TimeoutError") return t("dash.progTimeout");
  return t("dash.progLoadError");
}

function sum(series: DashPoint[], field: "views" | "posts"): number {
  return series.reduce((t, p) => t + p[field], 0);
}

/** The period's total, above its chart: "98,450 article views · 96 stories
 *  published · last 30 days". It reads with the card's title (pulled up toward
 *  it) and keeps clear room before the legend or the plot (2026-11-10: it sat
 *  16px under the title and 4px over the chart, the wrong way round). */
function TotalLine({
  items,
  period,
}: {
  items: { value: number; label: string; one?: string }[];
  period: string;
}) {
  const { intl } = useI18n();
  return (
    <div
      className={css({ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "6px 20px", marginTop: "-6px", marginBottom: "22px" })}
    >
      {items.map((it) => (
        <span key={it.label} className={css({ display: "inline-flex", alignItems: "baseline", gap: "6px" })}>
          <span
            className={css({ fontSize: "24px", fontWeight: 650, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" })}
          >
            {it.value.toLocaleString(intl)}
          </span>
          <span className={css({ fontSize: "14px" })} style={{ color: ac.sub }}>
            {it.value === 1 && it.one ? it.one : it.label}
          </span>
        </span>
      ))}
      <span className={css({ fontSize: "13px" })} style={{ color: ac.muted }}>
        {period}
      </span>
    </div>
  );
}

/** One bar of a strip mini row. */
interface MiniBar {
  key: string;
  value: number;
  /** "past" drawn soft, "now" (today / this hour) full, "future" a faint stub. */
  state: "past" | "now" | "future";
  /** The tooltip's top line: "Mon 9 Nov" / "11am – 12pm". */
  head: string;
  /** Its number line: "2,450 views" / "Still to come". */
  body: string;
}

/** The strip's mini rows (the week by day, today by hour): small bars scaled
 *  to the best one so far, the current one marked, the ones still to come
 *  faint stubs — the period visibly fills up.
 *
 *  Pointing at a bar shows the big charts' tooltip (white card, pop shadow)
 *  above it at once — the exact day or hour and its number — and lifts that
 *  bar to full strength. Keyboard: Tab to the row, arrow keys walk the bars. */
function MiniBars({
  bars,
  labels,
  label,
  gap,
}: {
  bars: MiniBar[];
  labels: React.ReactNode;
  label: string;
  gap: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...bars.filter((b) => b.state !== "future").map((b) => b.value));
  const H = 28;
  const n = bars.length;
  const current = bars.findIndex((b) => b.state === "now");

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.floor(((e.clientX - rect.left) / rect.width) * n);
    setHover(i >= 0 && i < n ? i : null);
  };
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const at = hover ?? (current >= 0 ? current : n - 1);
    setHover(Math.max(0, Math.min(n - 1, at + (e.key === "ArrowRight" ? 1 : -1))));
  };

  // Keep the card inside the cell: anchored left near the start, right near
  // the end, centred in between.
  const tip = hover !== null ? bars[hover] : null;
  const pct = hover !== null ? ((hover + 0.5) / n) * 100 : 0;
  const tipPos: React.CSSProperties =
    pct < 30
      ? { left: `${pct}%`, transform: "translateX(-14px)" }
      : pct > 70
        ? { right: `${100 - pct}%`, transform: "translateX(14px)" }
        : { left: `${pct}%`, transform: "translateX(-50%)" };

  return (
    <div
      className={css({ display: "grid", gap: "4px", maxWidth: "220px", marginTop: "6px" })}
    >
      {/* The bars and their tooltip share this box, so the tooltip can sit a
          fixed gap ABOVE the whole row: never under the pointer, never over a
          neighbouring bar. (The old offset was a computed value inside css(),
          which Panda cannot extract, so it was never applied and the tooltip
          fell onto the bars.) */}
      <div className={css({ position: "relative" })}>
        <div
          role="img"
          aria-label={label}
          tabIndex={0}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          onFocus={() => setHover(current >= 0 ? current : n - 1)}
          onBlur={() => setHover(null)}
          onKeyDown={onKey}
          className={css({
            display: "flex",
            alignItems: "flex-end",
            cursor: "default",
            outline: "none",
            borderRadius: "4px",
            _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "3px" },
          })}
          style={{ gap, height: H }}
        >
          {bars.map((b, i) => {
            const empty = b.state === "future" || b.value === 0;
            const lit = hover === i;
            return (
              <div key={b.key} className={css({ flex: 1, height: "100%", display: "flex", alignItems: "flex-end" })}>
                <div
                  className={css({ width: "100%", borderRadius: "3px 3px 1px 1px", transition: "opacity 120ms ease" })}
                  style={{
                    height: `${empty ? 3 : Math.max(4, Math.round((b.value / max) * H))}px`,
                    background: empty ? (lit ? ac.borderStrong : ac.rowLine) : ac.data,
                    opacity: lit || b.state !== "past" || empty ? 1 : hover !== null ? 0.4 : 0.55,
                  }}
                />
              </div>
            );
          })}
        </div>

        {tip ? (
          <div
            aria-hidden
            className={css({
              position: "absolute",
              bottom: "calc(100% + 8px)",
              zIndex: 2,
              pointerEvents: "none",
              whiteSpace: "nowrap",
              borderRadius: "10px",
              padding: "8px 10px",
              fontSize: "12px",
              lineHeight: 1.5,
            })}
            style={{ ...tipPos, background: ac.surface, boxShadow: ac.shadowMd }}
          >
            <div style={{ color: ac.muted }}>{tip.head}</div>
            <div className={css({ fontSize: "13px", fontWeight: 600, fontVariantNumeric: "tabular-nums" })}>{tip.body}</div>
          </div>
        ) : null}
      </div>
      {labels}
    </div>
  );
}

function countWord(n: number, field: "views" | "posts", t: Translate): string {
  return t(field === "views" ? (n === 1 ? "dash.view" : "dash.views") : n === 1 ? "dash.story" : "dash.stories");
}

/** The week, Mon–Sun, one bar a day, a letter under each. */
function WeekBars({ days, field, todayIso }: { days: DashPoint[]; field: "views" | "posts"; todayIso: string }) {
  const state = (d: string) => (d === todayIso ? "now" : d > todayIso ? "future" : "past") as MiniBar["state"];
  const t = useT();
  const cal = useDashCalendar();
  return (
    <MiniBars
      gap={6}
      label={t("dash.weekAria", {
        list: days
          .filter((p) => p.d <= todayIso)
          .map((p) => `${ymdParts(p.d, cal).wd} ${p[field].toLocaleString(cal.intl)}`)
          .join(", "),
      })}
      bars={days.map((p) => ({
        key: p.d,
        value: p[field],
        state: state(p.d),
        head: `${shortDay(p.d, cal)}${p.d === todayIso ? ` · ${t("dash.soFar")}` : ""}`,
        body:
          p.d > todayIso ? t("dash.stillToCome") : `${p[field].toLocaleString(cal.intl)} ${countWord(p[field], field, t)}`,
      }))}
      labels={
        <div className={css({ display: "flex", gap: "6px" })}>
          {days.map((p) => (
            <span
              key={p.d}
              className={css({ flex: 1, textAlign: "center", fontSize: "11px", lineHeight: 1 })}
              style={{ color: p.d === todayIso ? ac.text : ac.muted, fontWeight: p.d === todayIso ? 600 : 400 }}
            >
              {cal.letters[ymdParts(p.d, cal).dow]}
            </span>
          ))}
        </div>
      }
    />
  );
}

/** "12am" / "6am" / "12pm" / "6pm" / "3pm"; the 24-hour "00:00" / "15:00"
 *  in Khmer. */
function hourLabel(h: number, km = false): string {
  const hh = h % 24;
  if (km) return `${String(hh).padStart(2, "0")}:00`;
  return `${hh % 12 === 0 ? 12 : hh % 12}${hh < 12 ? "am" : "pm"}`;
}

/** Today, one bar an hour (0–23), time marks every six hours. */
function HourBars({ hours, field }: { hours: HourPoint[]; field: "views" | "posts" }) {
  const now = Number(siteNowIso().slice(11, 13));
  const state = (h: number) => (h === now ? "now" : h > now ? "future" : "past") as MiniBar["state"];
  const t = useT();
  const { km, intl } = useDashCalendar();
  return (
    <MiniBars
      gap={2}
      label={t("dash.hourAria", {
        list:
          hours
            .filter((p) => p.h <= now && p[field] > 0)
            .map((p) => `${hourLabel(p.h, km)} ${p[field].toLocaleString(intl)}`)
            .join(", ") || t("dash.nothingYet"),
      })}
      bars={hours.map((p) => ({
        key: String(p.h),
        value: p[field],
        state: state(p.h),
        head: `${hourLabel(p.h, km)} – ${hourLabel(p.h + 1, km)}${p.h === now ? ` · ${t("dash.soFar")}` : ""}`,
        body: p.h > now ? t("dash.stillToCome") : `${p[field].toLocaleString(intl)} ${countWord(p[field], field, t)}`,
      }))}
      labels={
        <div className={css({ display: "grid", gridTemplateColumns: "repeat(4, 1fr)" })}>
          {[0, 6, 12, 18].map((h) => (
            <span key={h} className={css({ fontSize: "11px", lineHeight: 1 })} style={{ color: ac.muted }}>
              {hourLabel(h, km)}
            </span>
          ))}
        </div>
      }
    />
  );
}

const chartCard = css({
  padding: "22px 24px 20px",
  display: "flex",
  flexDirection: "column",
  gap: "16px",
  minWidth: 0,
});

/** A chart card's head: title + one-line sub, and its period switch (7 / 30 /
 *  90 days, then Custom in the same track) sitting right above the chart. */
function ChartHead({
  title,
  sub,
  icon,
  range,
  onRange,
  todayIso,
  min,
}: {
  title: string;
  sub: string;
  /** The section's sidebar icon, in a grey circle before the title. */
  icon: IconName;
  range: DashRangeSpec;
  onRange: (r: DashRangeSpec) => void;
  todayIso: string;
  /** The earliest pickable day (fast-api 1.12.0 `viewsSince`). */
  min?: string;
}) {
  const custom = isCustomRange(range) ? range : null;
  const t = useT();
  const cal = useDashCalendar();
  return (
    <div
      className={css({
        display: "flex",
        // One row: the title block gives way (its subtitle wraps) before the
        // period switch is pushed onto a line of its own. Only a narrow card
        // stacks them.
        flexWrap: "nowrap",
        alignItems: "flex-start",
        justifyContent: "space-between",
        gap: "16px",
        "@media (max-width: 760px)": { flexWrap: "wrap" },
      })}
    >
      {/* The SECTION's lead (owner, 2026-11-10): with the "Articles" /
          "Programs" headings gone, this card opens each part of the page, so
          its title is bigger and bolder than any other card's, with the
          section's sidebar icon before it. */}
      <div className={css({ display: "flex", alignItems: "center", gap: "14px", minWidth: 0, flex: "1 1 auto" })}>
        <IconTile icon={icon} tone="neutral" size="lg" />
        <div className={css({ display: "grid", gap: "3px", minWidth: 0 })}>
          <h2
            className={css({
              margin: 0,
              fontSize: "24px",
              fontWeight: 700,
              letterSpacing: "-0.02em",
              lineHeight: 1.2,
              "[lang=km] &": { letterSpacing: 0 },
            })}
          >
            {title}
          </h2>
          <p className={css({ margin: 0, fontSize: "14px" })} style={{ color: ac.sub }}>
            {sub}
          </p>
        </div>
      </div>
      <div role="group" aria-label={t("dash.periodOf", { title })} className={cx(segTrack, css({ flex: "none" }))}>
        <SegThumb active={custom ? `custom:${custom.from}:${custom.to}` : String(range)} />
        {DASH_RANGES.map((r) => {
          const on = !custom && range === r;
          return (
            <button
              key={r}
              type="button"
              aria-pressed={on}
              onClick={() => onRange(r as DashRange)}
              className={cx(
                segButton,
                css({
                  height: "32px",
                  padding: "0 14px",
                  fontSize: "14px",
                  _focusVisible: {
                    outline: "2px solid var(--colors-admin-focus)",
                    outlineOffset: "2px",
                  },
                }),
              )}
              style={on ? segOnStyle : undefined}
            >
              {t("dash.nDays", { n: r })}
            </button>
          );
        })}
        <DateRangeControl
          value={custom}
          onApply={(r) => onRange(r)}
          max={todayIso}
          min={min}
          hint={min ? t("dash.rangeHintFrom", { date: `${fmtDay(min, cal)} ${cal.yr(min.slice(0, 4))}` }) : t("dash.rangeHint")}
        />
      </div>
    </div>
  );
}

/** One cell of the strip: label · when, the number, then one quiet line. */
function Stat({
  label,
  when,
  value,
  loading,
  unavailable,
  foot,
  extra,
}: {
  label: string;
  when: string;
  value: number | null;
  loading: boolean;
  unavailable?: string;
  foot: string;
  /** Under the foot: the week boxes' Mon–Sun mini row. */
  extra?: React.ReactNode;
}) {
  const quiet = css({
    fontSize: "13px",
    minHeight: "22px",
    display: "flex",
    alignItems: "center",
  });
  const { t, intl } = useI18n();
  return (
    <div
      className={css({
        padding: "18px 24px",
        display: "grid",
        gap: "6px",
        alignContent: "start",
        minWidth: 0,
      })}
    >
      <span className={css({ display: "grid", gap: "1px", fontSize: "13px" })}>
        {/* Title bigger than the date under it (owner, 2026-11-13); Khmer one
            step more, as its letters read smaller at the same size. */}
        <b className={css({ fontWeight: 500, fontSize: "15px", "[lang=km] &": { fontSize: "16px" } })} style={{ color: ac.text }}>
          {label}
        </b>
        <span style={{ color: ac.muted }}>{when}</span>
      </span>
      {loading ? (
        <>
          <Bar w={110} h={30} />
          <Bar w={150} h={14} />
        </>
      ) : value === null ? (
        <>
          <span
            className={css({ fontSize: "30px", fontWeight: 650, lineHeight: 1.1 })}
            style={{ color: ac.faint }}
          >
            —
          </span>
          <span className={quiet} style={{ color: ac.muted }}>
            {unavailable ?? t("dash.unavailable")}
          </span>
        </>
      ) : (
        <>
          {/* The number and its quiet word share one baseline: "1,562 views". */}
          <span className={css({ display: "flex", alignItems: "baseline", flexWrap: "wrap", gap: "2px 8px" })}>
            <span
              className={css({
                fontSize: "30px",
                fontWeight: 650,
                letterSpacing: "-0.02em",
                lineHeight: 1.1,
                fontVariantNumeric: "tabular-nums",
              })}
            >
              {value.toLocaleString(intl)}
            </span>
            <span className={css({ fontSize: "13px" })} style={{ color: ac.muted }}>
              {foot}
            </span>
          </span>
          {extra}
        </>
      )}
    </div>
  );
}

/** "Today" / "Yesterday" / "Mon 9 Nov": the week card's day headings. */
function weekDayHeading(iso: string, cal: DashCalendar, t: Translate): string {
  const d = siteDaysAgo(iso);
  return d === 0 ? t("time.today") : d === 1 ? t("time.yesterday") : shortDay(iso.slice(0, 10), cal);
}

/** Beside the article chart: the week's stories, newest first, grouped under a
 *  heading per day. Rows look like the ranked cards' rows: thumbnail, title,
 *  "author · desk · time", and the views so far at the right (fast-api
 *  1.11.2; older plugins and the REST fallback draw the row without them). */
function WeekCard({
  loading,
  stories,
  count,
  weekText,
  newsroom,
}: {
  loading: boolean;
  /** null = this path cannot list them (pre-1.9.0 plugin). */
  stories: WeekStory[] | null;
  count: number | null;
  weekText: string;
  newsroom: boolean;
}) {
  const more = stories && count !== null ? count - stories.length : 0;
  const t = useT();
  const cal = useDashCalendar();
  // A thumbnail column only when the path sends thumbnails at all, so an older
  // plugin does not draw a column of empty grey boxes.
  const withThumbs = !!stories?.some((s) => s.thumb !== undefined);

  // Newest first already; consecutive rows of one day share a heading.
  const groups: { key: string; heading: string; items: WeekStory[] }[] = [];
  for (const s of stories ?? []) {
    const key = s.date.slice(0, 10);
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.items.push(s);
    else groups.push({ key, heading: weekDayHeading(s.date, cal, t), items: [s] });
  }

  const rowClass = cx(
    rowLink,
    css({
      display: "grid",
      alignItems: "center",
      gap: "12px",
      padding: "8px 12px",
    }),
  );

  return (
    <Surface
      className={css({
        padding: "22px 12px 12px",
        display: "flex",
        flexDirection: "column",
        minWidth: 0,
        // Beside the chart (two columns): the CHART sets the row's height and
        // this card fills it (height 0 + min-height 100% = it takes no part
        // in sizing the row), its list scrolling inside. A busy week used to
        // make the card, and with it the chart card, grow (owner, 2026-11-11).
        "@media (min-width: 1181px)": { height: 0, minHeight: "100%" },
      })}
    >
      <div
        className={css({
          display: "flex",
          alignItems: "center",
          gap: "12px",
          padding: "0 12px 10px",
        })}
      >
        <IconTile icon="calendar" tone="neutral" />
        <div className={css({ display: "grid", flex: 1, minWidth: 0 })}>
          <div className={css({ display: "flex", alignItems: "baseline", gap: "8px", minWidth: 0 })}>
            <h2
              className={css({
                margin: 0,
                fontSize: "17px",
                fontWeight: 600,
                letterSpacing: "-0.01em",
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
                "[lang=km] &": { letterSpacing: 0 },
              })}
            >
              {t(newsroom ? "dash.publishedThisWeek" : "dash.youPublishedThisWeek")}
            </h2>
            {!loading && count ? (
              <span
                className={css({ fontSize: "15px", fontWeight: 500, fontVariantNumeric: "tabular-nums" })}
                style={{ color: ac.muted }}
              >
                {count.toLocaleString(cal.intl)}
              </span>
            ) : null}
          </div>
          <span className={css({ fontSize: "13px" })} style={{ color: ac.muted }}>
            {weekText}
          </span>
        </div>
        <Link href="/admin/articles?status=publish" className={textButtonClass("accent")}>
          {t("dash.viewAll")}
          <Icon name="chevronRight" size={16} strokeWidth={2} />
        </Link>
      </div>

      {loading ? (
        <div className={css({ display: "grid", gap: "10px", padding: "4px 12px" })} aria-busy>
          {Array.from({ length: 5 }, (_, i) => (
            <Bar key={i} w="100%" h={58} r={12} />
          ))}
        </div>
      ) : stories === null ? (
        <div className={css({ fontSize: "14px", padding: "12px" })} style={{ color: ac.muted }}>
          {t("dash.listNeedsFast")}
        </div>
      ) : stories.length === 0 ? (
        <div className={css({ fontSize: "14px", padding: "12px" })} style={{ color: ac.muted }}>
          {t("dash.nothingThisWeek")}
        </div>
      ) : (
        <>
          {/* The scroll area: fills what the header leaves; stacked under the
              chart (one column) it stops at 520px instead. */}
          <div
            className={css({
              display: "grid",
              alignContent: "start",
              gap: "6px",
              flex: "1 1 auto",
              minHeight: 0,
              overflowY: "auto",
              overscrollBehavior: "contain",
              "@media (max-width: 1180px)": { maxHeight: "520px" },
            })}
          >
            {groups.map((g) => (
              <section key={g.key} aria-label={g.heading}>
                <h3
                  className={css({
                    margin: 0,
                    padding: "6px 12px 2px",
                    fontSize: "12.5px",
                    fontWeight: 600,
                    letterSpacing: "0.01em",
                    "[lang=km] &": { letterSpacing: 0 },
                  })}
                  style={{ color: ac.muted }}
                >
                  {g.heading}
                </h3>
                <ul className={css({ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "2px" })}>
                  {g.items.map((s) => (
                    <li key={s.id}>
                      <Link
                        href={`/admin/articles/${s.id}`}
                        className={rowClass}
                        style={{ gridTemplateColumns: withThumbs ? "64px minmax(0, 1fr) auto" : "minmax(0, 1fr) auto" }}
                      >
                        {withThumbs ? <Thumb src={s.thumb ?? ""} /> : null}
                        <span className={css({ display: "grid", gap: "2px", minWidth: 0 })}>
                          <span
                            title={s.title}
                            className={css({
                              fontSize: "15px",
                              fontWeight: 500,
                              lineHeight: 1.6,
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            })}
                          >
                            {s.title}
                          </span>
                          <span
                            className={css({
                              fontSize: "12.5px",
                              whiteSpace: "nowrap",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                            })}
                            style={{ color: ac.muted }}
                          >
                            {[englishName(s.authorName), s.categoryNames?.[0], s.date ? rowTime(s.date, cal) : ""]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        </span>
                        {typeof s.views === "number" ? (
                          <span
                            title={t("dash.viewsSoFar", { n: s.views.toLocaleString(cal.intl) })}
                            className={css({ fontSize: "14px", fontWeight: 500, fontVariantNumeric: "tabular-nums" })}
                            style={{ color: ac.sub }}
                          >
                            {s.views.toLocaleString(cal.intl)}
                          </span>
                        ) : (
                          <span />
                        )}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          {more > 0 ? (
            <Link href="/admin/articles?status=publish" className={textButtonClass("accent", "md", css({ padding: "8px 12px 4px" }))}>
              {t("dash.moreThisWeek", { n: more.toLocaleString(cal.intl) })}
              <Icon name="chevronRight" size={16} strokeWidth={2} />
            </Link>
          ) : null}
        </>
      )}
    </Surface>
  );
}

/** One ranked row: what RankCard draws, whichever list it comes from. */
interface RankRow {
  key: string;
  title: string;
  views: number;
  /** null = nothing in the admin to open (a show with no program). */
  href: string | null;
  /** The quiet line under the title; "" draws none. */
  meta: string;
  /** Featured image / poster; "" draws an empty tile. */
  thumb: string;
}

function articleRow(a: TopPost, t: Translate): RankRow {
  return {
    key: String(a.id),
    title: a.title,
    views: a.views,
    href: `/admin/articles/${a.id}`,
    meta: [englishName(a.authorName), a.categoryNames[0], a.date ? publishedAgo(a.date, t) : ""]
      .filter(Boolean)
      .join(" · "),
    thumb: a.thumb,
  };
}

function programRow(p: ProgramRank): RankRow {
  return {
    key: p.id ? `m${p.id}` : `s${p.showId}`,
    title: p.title,
    views: p.views,
    href: p.id ? `/admin/programs/${p.id}` : null,
    meta: "",
    thumb: p.thumb,
  };
}

/** Top stories / Trending now / Most watched: a titled card of numbered rows. */
function RankCard({
  icon,
  tone,
  title,
  sub,
  action,
  rows,
  loading,
  dim = false,
  empty,
}: {
  icon: IconName;
  tone: TileTone;
  title: string;
  sub: string;
  action?: React.ReactNode;
  rows: RankRow[] | null;
  loading: boolean;
  dim?: boolean;
  empty?: string;
}) {
  const t = useT();
  return (
    <Surface className={css({ padding: "22px 12px 12px", minWidth: 0 })}>
      <div
        className={css({
          display: "flex",
          alignItems: "center",
          gap: "12px",
          padding: "0 12px 10px",
        })}
      >
        <IconTile icon={icon} tone={tone} />
        <div className={css({ display: "grid", flex: 1, minWidth: 0 })}>
          <h2
            className={css({
              margin: 0,
              fontSize: "17px",
              fontWeight: 600,
              letterSpacing: "-0.01em",
              "[lang=km] &": { letterSpacing: 0 },
            })}
          >
            {title}
          </h2>
          <span className={css({ fontSize: "13px" })} style={{ color: ac.muted }}>
            {sub}
          </span>
        </div>
        {action}
      </div>
      <RankList rows={rows} loading={loading} dim={dim} empty={empty ?? t("dash.noViewData")} />
    </Surface>
  );
}

/** Numbered rows: rank, thumbnail, title over its meta line, views at the
 *  right. Shared by the ranked cards and the day breakdown. */
function RankList({
  rows,
  loading,
  dim = false,
  empty,
  tail = null,
}: {
  rows: RankRow[] | null;
  loading: boolean;
  dim?: boolean;
  empty: string;
  /** A closing, unnumbered row for what the list leaves out — "+ 386 other
   *  articles · 1,278" — so the list adds up to the total it came from. */
  tail?: { label: string; views: number } | null;
}) {
  const { intl } = useI18n();
  if (loading) {
    return (
      <div className={css({ display: "grid", gap: "10px", padding: "4px 12px" })} aria-busy>
        {Array.from({ length: 5 }, (_, i) => (
          <Bar key={i} w="100%" h={58} r={12} />
        ))}
      </div>
    );
  }
  if (!rows || rows.length === 0) {
    return (
      <div className={css({ fontSize: "14px", padding: "12px" })} style={{ color: ac.muted }}>
        {empty}
      </div>
    );
  }
  const rowClass = cx(
    rowLink,
    css({
      display: "grid",
      gridTemplateColumns: "24px 64px minmax(0, 1fr) auto",
      alignItems: "center",
      gap: "12px",
      padding: "8px 12px",
    }),
  );
  return (
    <ol
      className={css({ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "2px" })}
      style={{ opacity: dim ? 0.55 : 1, transition: "opacity .15s" }}
    >
      {rows.map((a, i) => {
        const body = (
          <>
            <span
              className={css({ fontSize: "14px", fontWeight: 600, textAlign: "center", fontVariantNumeric: "tabular-nums" })}
              style={{ color: ac.muted }}
            >
              {i + 1}
            </span>
            <Thumb src={a.thumb} />
            <span className={css({ display: "grid", gap: "2px", minWidth: 0 })}>
              <span
                title={a.title}
                className={css({
                  fontSize: "15px",
                  fontWeight: 500,
                  lineHeight: 1.6,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                })}
              >
                {a.title}
              </span>
              {a.meta ? (
                <span
                  className={css({ fontSize: "12.5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}
                  style={{ color: ac.muted }}
                >
                  {a.meta}
                </span>
              ) : null}
            </span>
            <span
              className={css({ fontSize: "14px", fontWeight: 500, fontVariantNumeric: "tabular-nums" })}
              style={{ color: ac.sub }}
            >
              {a.views.toLocaleString(intl)}
            </span>
          </>
        );
        return (
          <li key={a.key}>
            {a.href ? (
              <Link href={a.href} className={rowClass}>
                {body}
              </Link>
            ) : (
              <div className={rowClass}>{body}</div>
            )}
          </li>
        );
      })}
      {tail && tail.views > 0 ? (
        <li
          className={css({
            display: "grid",
            gridTemplateColumns: "24px 64px minmax(0, 1fr) auto",
            alignItems: "center",
            gap: "12px",
            padding: "12px",
            fontSize: "14px",
            borderTop: "1px solid var(--colors-admin-row-line)",
            marginTop: "4px",
          })}
          style={{ color: ac.muted }}
        >
          <span />
          <span />
          <span>{tail.label}</span>
          <span className={css({ fontWeight: 500, fontVariantNumeric: "tabular-nums" })} style={{ color: ac.sub }}>
            {tail.views.toLocaleString(intl)}
          </span>
        </li>
      ) : null}
    </ol>
  );
}

/** 64 × 48, radius 8 — the Articles list's thumbnail shape, a little smaller.
 *  An empty tile (not a broken image) when there is no picture. */
function Thumb({ src }: { src: string }) {
  const box = { width: 64, height: 48, borderRadius: 8, display: "block", background: ac.surface3 } as const;
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail; next/image needs remotePatterns for the S3 host
    <img src={src} alt="" loading="lazy" style={{ ...box, objectFit: "cover" }} />
  ) : (
    <span aria-hidden style={box} />
  );
}

/** One chart day, broken down (fast-api 1.10.0). Articles: most read that
 *  day + published that day; programs: every program watched that day. */
function DayDialog({
  d,
  kind,
  point,
  articlesOnly,
  hasViews,
  onClose,
}: {
  d: string;
  kind: DayKind;
  /** That day's totals off the chart, for the line under the title. */
  point: DashPoint | null;
  articlesOnly: boolean;
  hasViews: boolean;
  onClose: () => void;
}) {
  const q = useDayBreakdown(d, kind);
  const b = q.data;
  const loading = q.isPending;
  const isToday = d === siteNowIso().slice(0, 10);
  const t = useT();
  const cal = useDashCalendar();
  const n = (v: number) => v.toLocaleString(cal.intl);

  // The breakdown's own totals win once it lands (1.11.0): they are what the
  // list adds up to. The chart's number shows meanwhile.
  const dayViews =
    kind === "programs" ? (b?.programsTotal ?? point?.views) : (b?.readTotal?.views ?? point?.views);
  const subParts: string[] = [];
  if (dayViews !== undefined && dayViews !== null && hasViews) {
    subParts.push(
      `${n(dayViews)} ${t(kind === "programs" ? "dash.lcProgramViews" : articlesOnly ? "dash.lcArticleViews" : "dash.lcPageviews")}`,
    );
  }
  if (point && kind === "articles") {
    subParts.push(t(point.posts === 1 ? "dash.storyPublishedN" : "dash.storiesPublishedN", { n: n(point.posts) }));
  }
  if (isToday) subParts.push(t("dash.soFarToday"));

  const failed = q.isError || (b && !b.available);

  return (
    <Dialog
      title={`${shortDay(d, cal)} ${cal.yr(d.slice(0, 4))}`}
      sub={subParts.join(" · ")}
      onClose={onClose}
      width={720}
    >
      {failed ? (
        <div className={css({ fontSize: "14px", padding: "8px 0" })} style={{ color: ac.muted }}>
          {b && !b.available && b.reason === "unknown_resource"
            ? t("dash.dayNeedsFast")
            : b && !b.available && b.reason === "TimeoutError"
              ? t("dash.dayTimeout")
              : t("dash.dayLoadError")}
        </div>
      ) : kind === "programs" ? (
        <div className={css({ display: "grid", gap: "8px" })}>
          <GroupHeading title={t("dash.programsWatched")} count={b ? b.programs.length : undefined} />
          <RankList
            rows={b ? b.programs.map(programRow) : null}
            loading={loading}
            empty={t("dash.noProgramViewsDay")}
            tail={
              b && b.programsTotal !== null
                ? {
                    label: t("dash.otherProgramPages"),
                    views: b.programsTotal - b.programs.reduce((t, p) => t + p.views, 0),
                  }
                : null
            }
          />
        </div>
      ) : (
        <div className={css({ display: "grid", gap: "20px" })}>
          <div className={css({ display: "grid", gap: "8px" })}>
            <GroupHeading
              title={t("dash.mostReadDay")}
              count={
                b
                  ? b.readTotal && b.readTotal.count > b.read.length
                    ? t("dash.topOf", { shown: b.read.length, total: n(b.readTotal.count) })
                    : b.read.length
                  : undefined
              }
            />
            <RankList
              rows={b ? b.read.map((a) => articleRow(a, t)) : null}
              loading={loading}
              empty={t("dash.noArticleViewsDay")}
              tail={
                b?.readTotal && b.readTotal.count > b.read.length
                  ? {
                      label: t(b.readTotal.count - b.read.length === 1 ? "dash.otherArticle" : "dash.otherArticles", {
                        n: n(b.readTotal.count - b.read.length),
                      }),
                      views: b.readTotal.views - b.read.reduce((t, a) => t + a.views, 0),
                    }
                  : null
              }
            />
          </div>
          <div className={css({ display: "grid", gap: "8px" })}>
            <GroupHeading title={t("dash.publishedDay")} count={b ? b.published.length : undefined} />
            <RankList
              rows={
                b
                  ? b.published.map((a) => ({
                      ...articleRow(a, t),
                      meta: [englishName(a.authorName), a.categoryNames[0], rowTime(a.date, cal)]
                        .filter(Boolean)
                        .join(" · "),
                    }))
                  : null
              }
              loading={loading}
              empty={t("dash.nothingPublishedDay")}
            />
          </div>
        </div>
      )}
    </Dialog>
  );
}

function Quiet({ text }: { text: string }) {
  return (
    <div
      className={css({
        padding: "46px 24px",
        fontSize: "13px",
        textAlign: "center",
        lineHeight: 1.6,
        maxWidth: "460px",
        marginInline: "auto",
      })}
      style={{ color: ac.muted }}
    >
      {text}
    </div>
  );
}
