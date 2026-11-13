import type { DashPoint } from "./dashboard";

// How a dashboard chart groups its days (owner's pick "A", 2026-11-11): one
// point per DAY up to 92 days, per WEEK (Monday to Sunday) up to 366, per
// MONTH beyond that. A year of daily points is 365 hair-thin slivers; a week
// or a month reads. fast-api 1.12.0 reports the same rule as `unit`
// (ams_fast_chart_unit), but grouping happens here, from the daily series, so
// the totals and the day breakdown keep using the real days.
//
// Client-safe on purpose (no server imports): DashboardScreen and charts.tsx
// are Client Components.

export type ChartUnit = "day" | "week" | "month";

/** One point on the chart: a day, or a week / month of days added up. `d` is
 *  the first day it covers, `to` the last (the same as `d` for a day). An
 *  edge week or month is cut to the window, so `d`/`to` are the real days
 *  inside it, never days outside the range. */
export interface ChartPoint extends DashPoint {
  to: string;
}

export function chartUnit(days: number): ChartUnit {
  return days <= 92 ? "day" : days <= 366 ? "week" : "month";
}

/** Parse by parts: `new Date("2026-08-05")` is UTC midnight and a day off in
 *  Phnom Penh. UTC throughout, where weekdays never move. */
function weekdayMon0(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
}

function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** The key that groups a day: itself, its week's Monday, or its month. */
function keyOf(ymd: string, unit: ChartUnit): string {
  if (unit === "week") return addDays(ymd, -weekdayMon0(ymd));
  if (unit === "month") return ymd.slice(0, 7);
  return ymd;
}

/** Group a dense daily series. Order is kept; sums are exact. */
export function bucketSeries(series: DashPoint[], unit: ChartUnit): ChartPoint[] {
  if (unit === "day") return series.map((p) => ({ ...p, to: p.d }));
  const out: ChartPoint[] = [];
  let key = "";
  for (const p of series) {
    const k = keyOf(p.d, unit);
    const last = out[out.length - 1];
    if (last && k === key) {
      last.views += p.views;
      last.posts += p.posts;
      last.to = p.d;
    } else {
      out.push({ d: p.d, to: p.d, views: p.views, posts: p.posts });
      key = k;
    }
  }
  return out;
}
