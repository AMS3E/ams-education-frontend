// One day of a dashboard chart, broken down (fast-api 1.10.0, `dash-day`):
// clicking a day on the article chart lists the most-read articles that day
// and the stories published that day; on the program chart, the programs
// watched that day.
//
// Like dashboard-programs.ts, called directly rather than through
// withRestFallback: there is no REST equivalent, and an older plugin answering
// `unknown_resource` must not count toward the shared breaker.

import { AdminAuthError } from "./client";
import { fastFetch, FastPathError, FAST_READS_ENABLED } from "./fast";
import { mapTop, type TopPost } from "./dashboard";
import { mapProgramRank, type ProgramRank } from "./dashboard-programs";

export type DayKind = "articles" | "programs";

export interface DayBreakdown {
  available: boolean;
  reason?: string;
  d: string;
  kind: DayKind;
  hasViews: boolean;
  /** articles: the 20 most-read articles that day, any age. */
  read: TopPost[];
  /** articles: stories published that day, each with its views that day. */
  published: TopPost[];
  /** articles: EVERY published article read that day (plugin 1.11.0) — the
   *  list above is a top 20, this is what it is out of. */
  readTotal: { count: number; views: number } | null;
  /** programs: every program-type view that day (plugin 1.11.0). */
  programsTotal: number | null;
  /** programs: every program watched that day, ranked (up to 50). */
  programs: ProgramRank[];
}

interface FastDay {
  d: string;
  kind: DayKind;
  hasViews: boolean;
  read?: Parameters<typeof mapTop>[0][];
  published?: Parameters<typeof mapTop>[0][];
  programs?: ProgramRank[];
  readTotal?: { count: number; views: number } | null;
  programsTotal?: number | null;
}

export async function readDayBreakdown(d: string, kind: DayKind, token?: string): Promise<DayBreakdown> {
  const none: DayBreakdown = {
    available: false,
    d,
    kind,
    hasViews: false,
    read: [],
    published: [],
    readTotal: null,
    programsTotal: null,
    programs: [],
  };
  if (!FAST_READS_ENABLED) return { ...none, reason: "fast_reads_disabled" };
  try {
    const { data } = await fastFetch<FastDay>("dash-day", { d, kind }, { token, timeoutMs: 30_000 });
    return {
      available: true,
      d: data.d,
      kind: data.kind,
      hasViews: data.hasViews,
      read: (data.read ?? []).map(mapTop),
      published: (data.published ?? []).map(mapTop),
      programs: (data.programs ?? []).map(mapProgramRank),
      readTotal: data.readTotal ?? null,
      programsTotal: data.programsTotal ?? null,
    };
  } catch (e) {
    if (e instanceof AdminAuthError) throw e;
    const reason = e instanceof FastPathError ? e.reason : e instanceof Error ? e.name : "unknown";
    console.warn(`[fast] dash-day unavailable (${reason})`);
    return { ...none, reason };
  }
}
