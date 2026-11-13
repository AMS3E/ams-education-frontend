// The dashboard's Programs section: program views per day and the most-watched
// programs (fast-api 1.9.0, resource `dash-programs`). Owner's split of
// 2026-11-10: the article chart counts articles, this counts programs.
//
// Its own request, because the program chart has its own period switch.
//
// NO REST FALLBACK, and NOT behind withRestFallback. WordPress REST has no
// daily view timeline at all, so there is nothing to fall back to — and an old
// plugin answers this resource with `unknown_resource`, which through
// withRestFallback would count toward the shared breaker and push every other
// admin read onto ~4s REST for a minute on each dashboard load until the
// upload. So the fast call is made directly and any fast-path failure becomes
// `available: false`, which the section says in words.

import { AdminAuthError } from "./client";
import { fastFetch, FastPathError, FAST_READS_ENABLED } from "./fast";
import { clampRange, isCustomRange, type DashRange, type DashRangeSpec } from "./constants";
import { decodeEntities } from "@/lib/api/mappers";
import type { DashPoint } from "./dashboard";

export interface ProgramRank {
  /** The program (movie) id, which /admin/programs/<id> opens; 0 for a show
   *  no program points at (nothing to open). */
  id: number;
  showId: number;
  title: string;
  /** Program page + show page + every episode, over the window. */
  views: number;
  /** Poster URL (plugin 1.10.0); "" when none. */
  thumb: string;
}

export interface ProgramStats {
  /** false when the fast path cannot answer (pre-1.9.0 plugin, or down). */
  available: boolean;
  /** Why not, in the plugin's words: `unknown_resource` = the plugin is
   *  older than 1.9.0; `TimeoutError` = WordPress took too long. The screen
   *  words its message off this. */
  reason?: string;
  range: DashRange;
  custom: { from: string; to: string } | null;
  /** false when WPP's summary table is missing. */
  hasViews: boolean;
  /** Dense daily series; `posts` is always 0 (the chart draws no bars here). */
  series: DashPoint[];
  total: number | null;
  top: ProgramRank[];
  /** fast-api 1.12.0, same meanings as on DashboardData. */
  pendingBefore: string | null;
  rankFrom: string | null;
  viewsSince: string | null;
}

interface FastProgramStats {
  range: number;
  custom: { from: string; to: string } | null;
  hasViews: boolean;
  series: DashPoint[];
  total: number | null;
  top: ProgramRank[] | null;
  /** Absent before plugin 1.12.0. */
  pendingBefore?: string | null;
  rankFrom?: string | null;
  viewsSince?: string | null;
}

function unavailable(spec: DashRangeSpec, reason: string): ProgramStats {
  return {
    available: false,
    reason,
    range: isCustomRange(spec) ? 30 : spec,
    custom: null,
    hasViews: false,
    series: [],
    total: null,
    top: [],
    pendingBefore: null,
    rankFrom: null,
    viewsSince: null,
  };
}

export function mapProgramRank(p: ProgramRank): ProgramRank {
  return { ...p, title: decodeEntities(p.title ?? "").trim() || "(untitled)", thumb: p.thumb ?? "" };
}

export async function readProgramStats(spec: DashRangeSpec, token?: string): Promise<ProgramStats> {
  if (!FAST_READS_ENABLED) return unavailable(spec, "fast_reads_disabled");
  try {
    const body = await fastFetch<FastProgramStats>(
      "dash-programs",
      isCustomRange(spec) ? { from: spec.from, to: spec.to } : { days: spec },
      // 30s, not the shared 10s: a 90-day window is a long scan of WPP's
      // summary table on a cold memo (owner report 2026-11-10 — 30 days
      // answered, 90 days hit the 10s cut-off and read as "old plugin").
      { token, timeoutMs: 30_000 },
    );
    const d = body.data;
    if (!d || !Array.isArray(d.series)) return unavailable(spec, "bad_shape");
    return {
      available: true,
      range: clampRange(d.range),
      custom: d.custom ?? null,
      hasViews: d.hasViews,
      series: d.series,
      total: d.total,
      top: (d.top ?? []).map(mapProgramRank),
      pendingBefore: d.pendingBefore ?? null,
      rankFrom: d.rankFrom ?? null,
      viewsSince: d.viewsSince ?? null,
    };
  } catch (e) {
    if (e instanceof AdminAuthError) throw e;
    const reason = e instanceof FastPathError ? e.reason : e instanceof Error ? e.name : "unknown";
    console.warn(`[fast] dash-programs unavailable (${reason}) — the Programs section says so`);
    return unavailable(spec, reason);
  }
}
