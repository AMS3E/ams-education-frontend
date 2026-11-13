"use client";

// Chart primitives for the admin dashboard — hand-drawn SVG, no chart library.
//
// The rules these follow are the dataviz skill's, and two of them decided the
// shape of this file:
//
//   NO DUAL AXIS. Pageviews (thousands) and stories published (single digits)
//   are different scales, so they are TWO stacked plots sharing one x-axis —
//   never one plot with two y-scales, which invents a correlation the data does
//   not contain. They read as one panel because they share the x labels and the
//   crosshair, not because they share a y.
//
//   TWO SERIES, SO A LEGEND. The trend panel shows pageviews and stories
//   published, so a small legend sits above it (the approved 2026-11-05
//   design), and the endpoint carries the one direct label.
//
// Everything else is the standard kit: 2px lines, a ~10% area wash, the
// articles as bars on a blended band (2026-11-10), solid hairline
// gridlines, axis text in ink tokens (never the data colour), and a crosshair
// that snaps to the nearest day for both pointer and keyboard.

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { css } from "@/styled-system/css";
import { ac } from "./tokens";
import { useI18n } from "./i18n";
import { KM_MONTHS, KM_WEEKDAYS, kmDayNum, kmMonth, kmWeekday, kmYear } from "@/lib/i18n/km-date";
import type { DashPoint } from "@/lib/admin/dashboard";
import type { ChartUnit } from "@/lib/admin/chart-buckets";

/** A chart point: a day, or a week / month of days added up (chart-buckets.ts).
 *  `to` = its last day; absent on a plain day. */
type TrendPoint = DashPoint & { to?: string };


/** Round a maximum up to a clean 1/2/5×10^n, so the axis reads 0 / 2,000 and
 *  never 0 / 1,873. Guards the empty case, which would divide by zero. */
export function niceMax(v: number): number {
  if (!Number.isFinite(v) || v <= 0) return 1;
  const mag = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / mag;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * mag;
}

/** A bar with its data-end rounded and its baseline square — never a pill.
 *  `up` draws a column growing from the bottom; otherwise a bar growing right. */
export function barPath(x: number, y: number, w: number, h: number, up = true): string {
  if (w <= 0 || h <= 0) return "";
  if (up) {
    const r = Math.min(4, w / 2, h);
    return `M${x},${y + h} V${y + r} A${r},${r} 0 0 1 ${x + r},${y} H${x + w - r} A${r},${r} 0 0 1 ${x + w},${y + r} V${y + h} Z`;
  }
  const r = Math.min(4, h / 2, w);
  return `M${x},${y} H${x + w - r} A${r},${r} 0 0 1 ${x + w},${y + r} V${y + h - r} A${r},${r} 0 0 1 ${x + w - r},${y + h} H${x} Z`;
}

function fmt(n: number, intl = "en-GB"): string {
  return n.toLocaleString(intl);
}

/* The dashboard's calendar words in the reader's language. English keeps
 * its fixed three-letter names (Intl's en-GB would say "Sept"); Khmer uses the
 * hand-built words in km-date.ts (ថ្ងៃ / ទី / ខែ / ឆ្នាំ, owner 2026-11-13),
 * never the browser's Intl, which may have no Khmer date data. */

const EN_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const EN_MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const EN_MONTHS = EN_MONTHS_LONG.map((m) => m.slice(0, 3));
const KM_WD = KM_WEEKDAYS.map((_, i) => kmWeekday(i));
const KM_MON = KM_MONTHS.map((_, i) => kmMonth(i + 1));

export interface DashCalendar {
  /** Weekday names, Sunday first ("Mon" / "ថ្ងៃចន្ទ"). */
  wd: string[];
  /** One letter per weekday, Sunday first ("M" / "ច"), for the week bars. */
  letters: string[];
  /** Short month names ("Nov" / "ខែវិច្ឆិកា"). */
  mon: string[];
  /** Full month names ("November" / "ខែវិច្ឆិកា"). */
  monLong: string[];
  /** A day of the month as written ("13" / "ទី13"). */
  dn: (d: number | string) => string;
  /** A year as written ("2026" / "ឆ្នាំ2026"). */
  yr: (y: number | string) => string;
  /** Number formatting locale ("en-GB" / "km-KH"). */
  intl: string;
  km: boolean;
}

const enDn = (d: number | string) => String(Number(d));
const enYr = (y: number | string) => String(y);

export function useDashCalendar(): DashCalendar {
  const { locale, intl, t } = useI18n();
  const letters = t("dash.weekLetters");
  return useMemo(() => {
    if (locale !== "km") {
      return { wd: EN_WEEKDAYS, letters: letters.split(" "), mon: EN_MONTHS, monLong: EN_MONTHS_LONG, dn: enDn, yr: enYr, intl, km: false };
    }
    return { wd: KM_WD, letters: letters.split(" "), mon: KM_MON, monLong: KM_MON, dn: kmDayNum, yr: kmYear, intl, km: true };
  }, [locale, intl, letters]);
}

/** "2026-08-05" -> "5 Aug" / "ទី5 ខែសីហា". Parsed by parts, never
 *  `new Date(string)`, whose bare-date branch is UTC and would shift the label
 *  a day in Phnom Penh. */
export function dayLabel(d: string, cal?: DashCalendar): string {
  const [y, m, day] = d.split("-").map(Number);
  if (!y || !m || !day) return d;
  return `${(cal?.dn ?? enDn)(day)} ${(cal?.mon ?? EN_MONTHS)[m - 1]}`;
}

/** A grouped point's x label: a week by its first day ("3 Mar"), a month as
 *  "Mar 2025" (a long window crosses years, so the year stays). */
function pointLabel(p: TrendPoint, unit: ChartUnit, cal: DashCalendar): string {
  if (unit === "month") return `${cal.mon[Number(p.d.slice(5, 7)) - 1]} ${cal.yr(p.d.slice(0, 4))}`;
  return dayLabel(p.d, cal);
}

/** The tooltip's heading: "5 Aug" for a day, "3 – 9 Mar 2025" for a week
 *  (cut to the window at the edges), "March 2025" for a month. */
function pointHeading(p: TrendPoint, unit: ChartUnit, cal: DashCalendar): string {
  if (unit === "day") return dayLabel(p.d, cal);
  if (unit === "month") return `${cal.monLong[Number(p.d.slice(5, 7)) - 1]} ${cal.yr(p.d.slice(0, 4))}`;
  const to = p.to ?? p.d;
  return `${dayLabel(p.d, cal)}${to !== p.d ? ` – ${dayLabel(to, cal)}` : ""} ${cal.yr(to.slice(0, 4))}`;
}

/** Width of the element, measured. setState fires from the observer callback (a
 *  subscription) rather than synchronously in the effect body, so it does not
 *  trip the repo's set-state-in-effect rule — same shape as ScaledAdFrame. */
function useWidth<T extends HTMLElement>(ref: React.RefObject<T | null>, initial = 640): number {
  const [w, setW] = useState(initial);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/* -------------------------------------------------------------------------- *
 * The trend panel (2026-11-05 restyle) — the approved design's chart: a
 * pageviews line with a soft wash, and right under it a row of blue
 * bars for articles published, on a band that blends the views wash
 * into a soft blue (2026-11-10). TWO PLOTS sharing one x-axis and one crosshair, never a
 * second y-scale on the same plot (dataviz rule: no dual axis).
 *
 * Two series, so a legend sits above (Pageviews dot, Articles square). The
 * last day, when it is today, is still filling up: its segment is dashed (no
 * direct label; the tooltip gives today's running count).
 *
 * Colours (2026-11-10): one teal for both plots, the views line and the
 * articles bars. They never share a plot; the legend tells them apart by
 * shape (dot vs square), each row is labelled and the tooltip names both.
 * from blue to its current teal. Exact counts are in the
 * per-day tooltip (pointer, or the arrow keys once the chart has focus).
 * -------------------------------------------------------------------------- */

const AXIS_W = 44; // y-label column
const AXIS_GAP = 12;
const H_VIEWS = 220;
// The articles row: a HEAT STRIP under the views plot (owner, 2026-11-10,
// back to "the squares" of the 2026-11-04 chart after bars, waves and bands
// were tried). One cell per day, side by side with a 2px surface gap; the
// teal's strength is the day's article count (30% at one article, full at the
// busiest day: one hue, light to dark, a sequential encoding); a day with none
// is a faint grey cell, never a hole. Its OWN strip under the views plot,
// never overlapping it (inside the views plot a height would read against the
// views axis). Clipped to the first and last day's centre like the views
// area, so the end cells are halves and every edge lines up. Labelled
// "Articles" (was "Stories"); exact counts in the tooltip.
const H_BARS = 44;
/** The views plot's extra height on a chart WITHOUT the stories row. */
const H_BARS_SPACE = 44;
/** Air between the views baseline and the heat strip's cells. */
const CELL_GAP = 8;
const ROW_GAP = 10;
const H_X = 22; // x-label row

/** Monotone cubic curve (Fritsch–Carlson, the d3 curveMonotoneX scheme)
 *  through the points, as an SVG path. Monotone on purpose: it smooths the
 *  RENDERING, never the data — a Catmull-Rom spline can overshoot and invent
 *  peaks that never happened, which on an analytics chart is a lie. */
function monotonePath(pts: { x: number; y: number }[]): string {
  const n = pts.length;
  if (n === 0) return "";
  if (n === 1) return `M${pts[0].x},${pts[0].y}`;

  const dx: number[] = [];
  const slope: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1].x - pts[i].x);
    slope.push((pts[i + 1].y - pts[i].y) / (dx[i] || 1));
  }
  // Tangent at each point: 0 across a local extremum, weighted harmonic mean
  // of the neighbour slopes elsewhere — the guarantee against overshoot.
  const tan: number[] = [slope[0]];
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) {
      tan.push(0);
    } else {
      const w1 = 2 * dx[i] + dx[i - 1];
      const w2 = dx[i] + 2 * dx[i - 1];
      tan.push((w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]));
    }
  }
  tan.push(slope[n - 2]);

  let d = `M${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const c1x = pts[i].x + dx[i] / 3;
    const c1y = pts[i].y + (tan[i] * dx[i]) / 3;
    const c2x = pts[i + 1].x - dx[i] / 3;
    const c2y = pts[i + 1].y - (tan[i + 1] * dx[i]) / 3;
    d += ` C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${pts[i + 1].x.toFixed(2)},${pts[i + 1].y.toFixed(2)}`;
  }
  return d;
}

/** A clean step so three equal steps cover `max`: 0 / 2,000 / 4,000 / 6,000. */
function niceStep(max: number): number {
  return niceMax(Math.max(max, 1) / 3);
}

export function TrendPanel({
  series,
  hasViews,
  todayIso,
  viewsLabel: viewsLabelProp,
  bars = true,
  unit = "day",
  plotHeight,
  onPick,
}: {
  series: TrendPoint[];
  hasViews: boolean;
  /** Today on the site's clock, "YYYY-MM-DD". When the last point is today it
   *  is drawn as still in progress. */
  todayIso: string;
  /** What the line counts, as the legend and tooltip say it ("Article views"). */
  viewsLabel?: string;
  /** The stories row under the line. Off for the program chart: one series,
   *  so no legend either (the card title names it), and the line takes the
   *  bars' height so both dashboard charts stand equally tall. */
  bars?: boolean;
  /** What one point is (chart-buckets.ts): a day, or a week / month added up
   *  on a long window. Changes the labels, the tooltip and the click hint. */
  unit?: ChartUnit;
  /** The line plot's height in px, overriding the default (the program
   *  chart passes a shorter one so its card ends level with Most watched,
   *  owner 2026-11-11). */
  plotHeight?: number;
  /** Click (or Enter / Space on the focused point): a day opens its
   *  breakdown; a week or month hands over its first and last day, and the
   *  dashboard zooms the window to it. */
  onPick?: (d: string, to: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const width = useWidth(wrapRef);
  const [hover, setHover] = useState<number | null>(null);
  const clipId = useId();
  const { t } = useI18n();
  const cal = useDashCalendar();
  const viewsLabel = viewsLabelProp ?? t("stat.pageviews");

  const n = series.length;
  const left = AXIS_W + AXIS_GAP;
  const plotW = Math.max(80, width - left - 6);
  const band = n > 0 ? plotW / n : 0;
  const hViews = plotHeight ?? (bars ? H_VIEWS : H_VIEWS + ROW_GAP + H_BARS_SPACE);
  // The stories row starts AT the views baseline: no gap between the plots.
  const totalH = hViews + (bars ? H_BARS : 0) + ROW_GAP + H_X;
  const barsTop = hViews;

  const step = niceStep(Math.max(...series.map((p) => p.views), 0));
  const top = step * 3;
  const maxPosts = Math.max(...series.map((p) => p.posts), 1);

  const cx = (i: number) => left + band * (i + 0.5);
  const yViews = (v: number) => hViews - (v / top) * (hViews - 4);

  const last = n - 1;
  // The last point is still filling when it covers today (a day, or the week
  // / month that ends today).
  const partial = n > 0 && (series[last].to ?? series[last].d) === todayIso;
  const pick = (i: number) => onPick?.(series[i].d, series[i].to ?? series[i].d);
  const noun = t(`dash.noun.${unit}`);
  const pts = series.map((p, i) => ({ x: cx(i), y: yViews(p.views) }));
  // Solid through the last COMPLETE day; the in-progress day gets its own
  // dashed segment so a half-day dip never reads as a real drop.
  const solid = monotonePath(partial ? pts.slice(0, -1) : pts);
  const area = n > 0 ? `${monotonePath(pts)} L${cx(last).toFixed(2)},${hViews} L${cx(0).toFixed(2)},${hViews} Z` : "";
  const dashed = partial && n > 1 ? `M${pts[n - 2].x},${pts[n - 2].y} L${pts[last].x},${pts[last].y}` : "";

  const barFloor = barsTop + H_BARS;
  // The heat strip's cells: CELL_GAP of air under the views baseline, then
  // the rest of the row; a 2px surface gap between days (1px when narrow).
  const cellTop = barsTop + CELL_GAP;
  const cellH = barFloor - cellTop;
  const cellGap = band >= 8 ? 2 : 1;

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - rect.left - left) / band);
    setHover(i >= 0 && i < n ? i : null);
  };
  const onClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!onPick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const i = Math.floor((e.clientX - rect.left - left) / band);
    if (i >= 0 && i < n) pick(i);
  };
  const onKey = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (onPick && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      pick(hover ?? last);
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const at = hover ?? last;
    setHover(Math.max(0, Math.min(last, at + (e.key === "ArrowRight" ? 1 : -1))));
  };

  // ~6 evenly spaced date labels, always ending on the last day ("Today").
  const tickEvery = Math.max(1, Math.round(n / 5));
  const isTick = (i: number) => i === last || (i % tickEvery === 0 && last - i >= tickEvery * 0.6);

  return (
    <div className={css({ display: "flex", flexDirection: "column", gap: "16px" })}>
      {/* Legend on every chart, single series too (owner, 2026-11-10: the
          program chart gets "Program views" like the article chart), so the
          two cards read the same way. */}
      {hasViews || bars ? (
        <div className={css({ display: "flex", gap: "16px", fontSize: "13px" })} style={{ color: ac.sub }}>
          {hasViews ? (
            <span className={css({ display: "inline-flex", alignItems: "center", gap: "6px" })}>
              <span style={{ width: 10, height: 10, borderRadius: 999, background: ac.data }} />
              {viewsLabel}
            </span>
          ) : null}
          {bars ? (
            <span className={css({ display: "inline-flex", alignItems: "center", gap: "6px" })}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: ac.bar }} />
              {t("dash.legendArticlesPublished")}
            </span>
          ) : null}
        </div>
      ) : null}

      <div ref={wrapRef} className={css({ position: "relative", width: "100%" })}>
        <svg
          width="100%"
          height={totalH}
          viewBox={`0 0 ${Math.max(width, 1)} ${totalH}`}
          role="img"
          tabIndex={0}
          aria-label={t("dash.chartAria", {
            label: viewsLabel,
            noun,
            unavailable: hasViews ? "" : t("dash.chartAriaUnavailable"),
            bars: bars ? t("dash.chartAriaBars") : "",
            n,
            nouns: t(`dash.nouns.${unit}`),
            enter: onPick ? (unit === "day" ? t("dash.chartAriaEnterDay") : t("dash.chartAriaEnterDays")) : "",
          })}
          onPointerMove={onMove}
          onPointerLeave={() => setHover(null)}
          onBlur={() => setHover(null)}
          onKeyDown={onKey}
          onClick={onClick}
          style={onPick ? { cursor: "pointer" } : undefined}
          className={css({
            display: "block",
            overflow: "visible",
            outline: "none",
            _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "4px", borderRadius: "8px" },
          })}
        >
          <defs>
            <clipPath id={clipId}>
              <rect x={left} y={-8} width={plotW} height={totalH + 8} />
            </clipPath>
            {/* The articles row stops where the views line does: on the first
                and last day's centre. So the first and last bar are cut in
                half there (owner, 2026-11-10) and every edge lines up. */}
            {bars && n > 0 ? (
              <clipPath id={`${clipId}-days`}>
                <rect x={cx(0)} y={barsTop - 2} width={Math.max(0, cx(last) - cx(0))} height={H_BARS + 4} />
              </clipPath>
            ) : null}
          </defs>

          {/* views plot: solid hairline grid, a stronger baseline, labels in ink */}
          {[0, 1, 2, 3].map((k) => (
            <g key={k}>
              <line x1={left} x2={left + plotW} y1={yViews(step * k)} y2={yViews(step * k)} stroke={k === 0 ? ac.border : ac.rowLine} strokeWidth={1} />
              <text x={AXIS_W} y={yViews(step * k) + 4} textAnchor="end" fontSize={12} fill={ac.muted} className={css({ fontVariantNumeric: "tabular-nums" })}>
                {fmt(step * k, cal.intl)}
              </text>
            </g>
          ))}

          {hasViews && n > 0 ? (
            <g clipPath={`url(#${clipId})`}>
              <path d={area} fill={ac.dataSoft} />
              <path d={solid} fill="none" stroke={ac.data} strokeWidth={2.25} strokeLinejoin="round" strokeLinecap="round" />
              {dashed ? <path d={dashed} fill="none" stroke={ac.data} strokeWidth={2.25} strokeDasharray="4 4" strokeLinecap="round" /> : null}
              <circle cx={cx(last)} cy={yViews(series[last].views)} r={5} fill={ac.data} stroke={ac.surface} strokeWidth={3} />
            </g>
          ) : null}

          {/* articles row: a HEAT STRIP (owner, 2026-11-10, "the squares" of
              the 2026-11-04 chart): one cell per day, side by side, the
              colour's strength = articles that day (one hue, light to full); a
              day with none is a faint grey cell, never a hole. Clipped to the
              first and last day's centre like the views area, so the end cells
              are halves and every edge lines up. */}
          {bars ? (
            <>
              <text x={AXIS_W} y={cellTop + cellH / 2 + 4} textAnchor="end" fontSize={12} fill={ac.muted}>
                {t("common.articles")}
              </text>
              <g clipPath={`url(#${clipId}-days)`}>
                {series.map((p, i) => (
                  <rect
                    key={p.d}
                    x={left + band * i + cellGap / 2}
                    y={cellTop}
                    width={Math.max(0.5, band - cellGap)}
                    height={cellH}
                    rx={Math.min(5, (band - cellGap) / 3)}
                    fill={p.posts > 0 ? (hover === i ? ac.barHover : ac.bar) : ac.rowLine}
                    fillOpacity={p.posts > 0 && hover !== i ? 0.3 + 0.7 * (p.posts / maxPosts) : 1}
                  />
                ))}
              </g>
            </>
          ) : null}

          {/* shared x labels */}
          {series.map((p, i) =>
            isTick(i) ? (
              <text
                key={p.d}
                x={i === last ? left + plotW : cx(i)}
                y={totalH - 5}
                textAnchor={i === last ? "end" : "middle"}
                fontSize={12}
                fill={ac.muted}
                className={css({ fontVariantNumeric: "tabular-nums" })}
              >
                {i === last && partial
                  ? t(unit === "day" ? "time.today" : unit === "week" ? "dash.thisWeekTick" : "time.thisMonth")
                  : pointLabel(p, unit, cal)}
              </text>
            ) : null,
          )}

          {/* the crosshair spans BOTH plots: one pointer, one day */}
          {hover !== null && series[hover] ? (
            <line x1={cx(hover)} x2={cx(hover)} y1={0} y2={bars ? barsTop + H_BARS : hViews} stroke={ac.borderStrong} strokeWidth={1} />
          ) : null}
        </svg>

        {hover !== null && series[hover] ? (
          <Tooltip
            x={cx(hover)}
            width={width}
            point={series[hover]}
            hasViews={hasViews}
            today={(series[hover].to ?? series[hover].d) === todayIso}
            heading={pointHeading(series[hover], unit, cal)}
            viewsLabel={viewsLabel.toLowerCase()}
            bars={bars}
            hint={onPick ? (unit === "day" ? t("dash.clickBreakdown") : t("dash.clickDays")) : ""}
          />
        ) : null}
      </div>
    </div>
  );
}

/** Value leads, label follows. A white card with the pop shadow. */
function Tooltip({
  x,
  width,
  point,
  hasViews,
  today,
  heading,
  viewsLabel,
  bars,
  hint,
}: {
  x: number;
  width: number;
  point: DashPoint;
  hasViews: boolean;
  today: boolean;
  /** "5 Aug", "3 – 9 Mar 2025" or "March 2025" (see pointHeading). */
  heading: string;
  viewsLabel: string;
  bars: boolean;
  hint: string;
}) {
  const flip = x > width - 170;
  const { t, intl } = useI18n();
  return (
    <div
      className={css({ position: "absolute", top: "4px", pointerEvents: "none", borderRadius: "12px", padding: "10px 12px", fontSize: "13px", minWidth: "150px", zIndex: 2 })}
      style={{
        left: flip ? undefined : `${x + 12}px`,
        right: flip ? `${width - x + 12}px` : undefined,
        background: ac.surface,
        boxShadow: ac.shadowMd,
      }}
    >
      <div className={css({ fontSize: "12px", marginBottom: "6px" })} style={{ color: ac.muted }}>
        {heading}
        {today ? ` · ${t("dash.soFar")}` : ""}
      </div>
      {hasViews ? <TooltipRow intl={intl} value={point.views} label={viewsLabel} swatch={<span style={{ width: 8, height: 8, borderRadius: 999, background: ac.data }} />} /> : null}
      {bars ? (
        <TooltipRow intl={intl} value={point.posts} label={t(point.posts === 1 ? "dash.article" : "dash.articles")} swatch={<span style={{ width: 8, height: 8, borderRadius: 2, background: ac.bar }} />} />
      ) : null}
      {hint ? (
        <div className={css({ fontSize: "12px", marginTop: "6px" })} style={{ color: ac.muted }}>
          {hint}
        </div>
      ) : null}
    </div>
  );
}

function TooltipRow({ value, label, swatch, intl }: { value: number; label: string; swatch: React.ReactNode; intl: string }) {
  return (
    <div className={css({ display: "flex", alignItems: "center", gap: "7px", lineHeight: 1.7 })}>
      {swatch}
      <span className={css({ fontWeight: 600, fontVariantNumeric: "tabular-nums" })}>{fmt(value, intl)}</span>
      <span style={{ color: ac.muted }}>{label}</span>
    </div>
  );
}

/* -------------------------------------------------------------------------- *
 * Sparkline — the shape inside a KPI cell.
 *
 * It repeats the series the big chart plots below it, which the dataviz rules
 * would normally call redundant. It is here because the owner asked for the
 * reference dashboards' KPI anatomy specifically, and it does earn its place at
 * this size: the tile answers "which way, how steadily" at a glance, the panel
 * answers "on which days". Kept deliberately bare — no axis, no labels, no
 * tooltip — so it reads as a shape and never competes with the real chart.
 * -------------------------------------------------------------------------- */

export function Sparkline({
  values,
  width = 118,
  height = 38,
  kind = "line",
}: {
  values: number[];
  width?: number;
  height?: number;
  kind?: "line" | "bars";
}) {
  const n = values.length;
  if (n === 0) return null;
  const max = Math.max(...values, 1);
  const pad = 3;
  const h = height - pad * 2;

  if (kind === "bars") {
    const band = width / n;
    const bw = Math.max(1.5, Math.min(6, band - 2));
    return (
      <svg width={width} height={height} aria-hidden className={css({ display: "block", overflow: "visible" })}>
        {values.map((v, i) => {
          const bh = Math.max(1, (v / max) * h);
          return <path key={i} d={barPath(band * i + (band - bw) / 2, pad + h - bh, bw, bh)} fill={ac.data} fillOpacity={0.85} />;
        })}
      </svg>
    );
  }

  const x = (i: number) => (n === 1 ? width / 2 : (i / (n - 1)) * width);
  const y = (v: number) => pad + h - (v / max) * h;
  const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  return (
    <svg width={width} height={height} aria-hidden className={css({ display: "block", overflow: "visible" })}>
      <path d={`M${x(0)},${height} L${pts.split(" ").join(" L")} L${x(n - 1)},${height} Z`} fill={ac.data} fillOpacity={0.1} />
      <polyline points={pts} fill='none' stroke={ac.data} strokeWidth={2} strokeLinejoin='round' strokeLinecap='round' />
      <circle cx={x(n - 1)} cy={y(values[n - 1])} r={3} fill={ac.data} stroke={ac.surface} strokeWidth={2} />
    </svg>
  );
}

/* -------------------------------------------------------------------------- *
 * Rank bars — the author leaderboard.
 * -------------------------------------------------------------------------- */

export function RankBars({ rows }: { rows: { id: number; name: string; count: number }[] }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const width = useWidth(wrapRef, 300);
  const max = Math.max(...rows.map(r => r.count), 1);
  // Name column, then the track, then room for the value at the tip.
  const nameW = Math.min(132, Math.max(88, width * 0.42));
  const valueW = 30;
  const trackW = Math.max(24, width - nameW - valueW - 12);

  return (
    <div ref={wrapRef} className={css({ display: "flex", flexDirection: "column", gap: "10px" })}>
      {rows.map(r => (
        <div key={r.id} className={css({ display: "flex", alignItems: "center", gap: "10px" })}>
          <div
            className={css({ fontSize: "14px", lineClamp: 1, wordBreak: "break-all", flex: "none" })}
            style={{ width: `${nameW}px` }}
            title={r.name}>
            {r.name || "—"}
          </div>
          <svg width={trackW} height={10} className={css({ flex: "none", display: "block" })} aria-hidden>
            <path d={barPath(0, 1, (r.count / max) * trackW, 8, false)} fill={ac.data} fillOpacity={0.85} />
          </svg>
          <div
            className={css({ fontSize: "12.5px", fontVariantNumeric: "tabular-nums", flex: "none", textAlign: "right" })}
            style={{ width: `${valueW}px`, color: ac.sub }}>
            {r.count}
          </div>
        </div>
      ))}
    </div>
  );
}

/** The thin bar under a ranked title (Top stories, Trending now): the row's
 *  views against the list's leader, 3px on a gray track. */
export function ShareRule({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.max(2, (value / max) * 100) : 0;
  return (
    <div className={css({ height: "3px", borderRadius: "999px", overflow: "hidden" })} style={{ background: ac.surface3 }} aria-hidden>
      <div className={css({ height: "100%", borderRadius: "999px" })} style={{ width: `${pct}%`, background: ac.data }} />
    </div>
  );
}

/* -------------------------------------------------------------------------- *
 * Delta — "vs the 7 days before": a small gray chip with a coloured arrow and
 * the percentage, then the comparison in quiet words (the approved strip).
 * Colour INFORMS (up green, down red) and is never the only channel — the
 * arrow's direction carries it too.
 * -------------------------------------------------------------------------- */

export function Delta({ current, previous, label }: { current: number | null; previous: number | null; label: string }) {
  const { t } = useI18n();
  const wrap = css({ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px", minHeight: "22px" });
  if (current === null || previous === null) {
    return (
      <span className={wrap} style={{ color: ac.muted }}>
        {t("dash.deltaNone")}
      </span>
    );
  }
  if (previous === 0) {
    return (
      <span className={wrap} style={{ color: ac.muted }}>
        {current === 0 ? t("dash.deltaNoneNone", { label }) : t("dash.deltaUpFromNone", { label })}
      </span>
    );
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  const flat = pct === 0;
  return (
    <span className={wrap} style={{ color: ac.muted }}>
      <span
        className={css({ display: "inline-flex", alignItems: "center", gap: "3px", height: "22px", padding: "0 8px", borderRadius: "999px", fontSize: "12px", fontWeight: 600, fontVariantNumeric: "tabular-nums" })}
        style={{ background: ac.fill, color: ac.sub }}
      >
        {flat ? (
          "±"
        ) : (
          <svg width={12} height={12} viewBox="0 0 24 24" fill="none" stroke={pct > 0 ? ac.good : ac.danger} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d={pct > 0 ? "M12 19V5 M5 12l7-7 7 7" : "M12 5v14 M19 12l-7 7-7-7"} />
          </svg>
        )}
        <span className={css({ srOnly: true })}>{t(flat ? "dash.deltaNoChange" : pct > 0 ? "dash.deltaUp" : "dash.deltaDown")}</span>
        {Math.abs(pct)}%
      </span>
      {label}
    </span>
  );
}
