"use server";

// All Episodes' writes (afa 1.31.0): move a batch of episodes into a program's
// season, or move a batch to the trash. ONE plugin call per action, which
// works for at most ~15s and names the ids it had no time for; the screen
// calls again with those, so a long job shows progress instead of hanging.

import { redirect } from "next/navigation";
import { revalidateTag } from "next/cache";
import { adminFetch, AdminAuthError, AdminApiError } from "./client";
import { readShowSeasons } from "./program-edit";
import { getT } from "@/lib/i18n/server";

export interface BulkResult {
  ok: boolean;
  error?: string;
  /** Done in this call. */
  done: number[];
  /** Refused one by one (no permission, not an episode). */
  failed: number[];
  /** Not reached in this call's time box: send these again. */
  left: number[];
}

const BATCH_TIMEOUT = 60_000;

function cleanIds(ids: unknown): number[] {
  return Array.isArray(ids) ? [...new Set(ids.map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 200) : [];
}

async function fail(tag: string, e: unknown): Promise<BulkResult> {
  if (e instanceof AdminAuthError) redirect("/login");
  const t = await getT();
  console.warn(`[episodes/${tag}] ${e instanceof AdminApiError ? `WP ${e.status} on ${e.path}: ${e.detail}` : e instanceof Error ? e.message : String(e)}`);
  return { ok: false, error: t("programs.all.bulkFailed"), done: [], failed: [], left: [] };
}

/** Move episodes into the program whose episode container is `showId`, into
 *  `season` (from that show's real season list), or by their label when the
 *  show has no seasons yet (`season` null). Addresses never change. */
export async function moveEpisodesAction(ids: number[], showId: number, season: { index: number; name: string } | null): Promise<BulkResult> {
  const clean = cleanIds(ids);
  if (!clean.length || !Number.isInteger(showId) || showId <= 0) return { ok: true, done: [], failed: [], left: [] };
  try {
    const { data } = await adminFetch<{ data: { moved: number[]; failed: number[]; left: number[] } }>("/wp/v2/web/episodes/move", {
      method: "POST",
      body: { ids: clean, tv_show: showId, ...(season ? { season: { index: season.index, name: season.name } } : {}) },
      timeoutMs: BATCH_TIMEOUT,
    });
    revalidateTag("episodes", "max");
    revalidateTag(`tv-show:${showId}`, "max");
    return { ok: true, done: data.data.moved ?? [], failed: data.data.failed ?? [], left: data.data.left ?? [] };
  } catch (e) {
    return fail("move", e);
  }
}

/** Move episodes to the trash (wp-admin keeps them 30 days). */
export async function trashEpisodesAction(ids: number[]): Promise<BulkResult> {
  const clean = cleanIds(ids);
  if (!clean.length) return { ok: true, done: [], failed: [], left: [] };
  try {
    const { data } = await adminFetch<{ data: { trashed: number[]; failed: number[]; left: number[] } }>("/wp/v2/web/episodes/trash", {
      method: "POST",
      body: { ids: clean },
      timeoutMs: BATCH_TIMEOUT,
    });
    revalidateTag("episodes", "max");
    return { ok: true, done: data.data.trashed ?? [], failed: data.data.failed ?? [], left: data.data.left ?? [] };
  } catch (e) {
    return fail("trash", e);
  }
}

/** A container's seasons for the Move dialog's second menu. null = couldn't
 *  read them (the dialog then files by label). */
export async function showSeasonsAction(showId: number): Promise<{ index: number; name: string; count: number }[] | null> {
  if (!Number.isInteger(showId) || showId <= 0) return null;
  const s = await readShowSeasons(showId).catch(() => null);
  return s ? s.seasons : null;
}

/** Every episode id matching a filter + search, for "Select all N". */
export async function matchingEpisodeIdsAction(filter: "all" | "none", q: string): Promise<number[] | null> {
  try {
    const { data } = await adminFetch<{ data: { ids: number[] } }>("/wp/v2/web/episodes-index", {
      query: { filter: filter === "none" ? "none" : "all", q: String(q ?? "").slice(0, 100), ids: 1 },
    });
    return data.data.ids ?? [];
  } catch (e) {
    if (e instanceof AdminAuthError) redirect("/login");
    return null;
  }
}
