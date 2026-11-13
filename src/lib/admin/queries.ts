"use client";

// TanStack Query layer for the admin dashboard: query keys, fetchers against
// the /api/admin/* BFF routes, and the hooks the converted screens use. The
// only cache tier since A6 — the BFF serves fresh fast-path reads on every
// request, so this browser cache just dedupes and powers instant back/forward.
//
// Imports from the server data layer are TYPE-ONLY (erased at compile time),
// so nothing here drags next/headers into the client bundle.

import { useState } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { logoutAction } from "@/lib/auth/actions";
import { DEFAULT_STATUSES, type DashRangeSpec } from "./constants";
import type { PostListResult } from "./posts";
import type { DashboardData } from "./dashboard";
import type { ProgramStats } from "./dashboard-programs";
import type { DayBreakdown, DayKind } from "./dashboard-day";
import type { CategoryNode } from "./categories";
import type { AuthorOption } from "./users";
import type { ProgramItem } from "./programs";
import type { MediaListResult } from "./media";
import type { TagListResult } from "./tags";
import type { EpisodeIndexQuery, EpisodeIndexResult } from "./episodes-index";

/** The Articles list's filter state, normalized (status always set — the
 *  screen defaults it to DEFAULT_STATUSES) so one logical view maps to one
 *  cache entry. Mirrors what /api/admin/posts reads. */
export interface PostListFilters {
  page: number;
  q: string;
  status: string;
  category: string;
  author: string;
  date: string;
}

export interface MediaListFilters {
  page: number;
  q: string;
  type: string;
  /** Files per page: whole rows of the grid (MediaScreen works it out from
   *  the column count, 2026-11-11). 0 = not measured yet, nothing fetched. */
  perPage: number;
}

export interface TagListFilters {
  page: number;
  q: string;
  /** "used" (default) | "name" | "least" — see TagSort. */
  sort: string;
}

/** BFF payloads: the server result + when it was actually pulled from
 *  WordPress ("updated Xm ago" runs on fetchedAt, NOT dataUpdatedAt — a warm
 *  SERVER cache hit would otherwise read "just now" for data up to 30min old). */
export type PostsPayload = PostListResult & { fetchedAt: number };
export type DashboardPayload = DashboardData & { fetchedAt: number };
export type ProgramStatsPayload = ProgramStats & { fetchedAt: number };
export type DayBreakdownPayload = DayBreakdown & { fetchedAt: number };
export type MediaPayload = MediaListResult & { fetchedAt: number };
export type TagsPayload = TagListResult & { fetchedAt: number };
export interface CategoriesPayload {
  items: CategoryNode[];
  fetchedAt: number;
}
export interface AuthorsPayload {
  items: AuthorOption[];
  fetchedAt: number;
}
export interface ProgramsPayload {
  items: ProgramItem[];
  fetchedAt: number;
}

export const adminKeys = {
  /** Prefixes matching every page/filter of a resource — invalidation targets. */
  postsRoot: ["admin", "posts"] as const,
  mediaRoot: ["admin", "media"] as const,
  tagsRoot: ["admin", "tags"] as const,

  posts: (f: PostListFilters) => ["admin", "posts", f] as const,
  media: (f: MediaListFilters) => ["admin", "media", f] as const,
  tags: (f: TagListFilters) => ["admin", "tags", f] as const,
  /** Every range of the dashboard — what Refresh invalidates. */
  dashboardRoot: ["admin", "dashboard"] as const,
  dashboard: (range: DashRangeSpec) =>
    ["admin", "dashboard", typeof range === "number" ? range : `${range.from}_${range.to}`] as const,
  /** Under dashboardRoot on purpose: the screen's Refresh reloads both halves. */
  dashboardPrograms: (range: DashRangeSpec) =>
    ["admin", "dashboard", "programs", typeof range === "number" ? range : `${range.from}_${range.to}`] as const,
  dashboardDay: (d: string, kind: DayKind) => ["admin", "dashboard", "day", kind, d] as const,
  categories: ["admin", "categories"] as const,
  authors: ["admin", "authors"] as const,
  programs: ["admin", "programs"] as const,
  /** Every All Episodes view — the invalidation target after a move or trash. */
  episodesRoot: ["admin", "episodes"] as const,
  episodes: (f: EpisodeIndexQuery) => ["admin", "episodes", f.filter, f.q, f.page] as const,
  /** Per-menu: switching menus keeps each one's items cached. */
  menus: (slug: string) => ["admin", "menus", slug] as const,
};

/** GET a BFF route. A 401 means the session died — leave the SPA for the
 *  login page (throwing too so the query settles instead of hanging).
 *
 *  Goes through logoutAction() rather than a plain navigation: it clears the
 *  httpOnly session cookies server-side first. Without that, the login
 *  page's own session check could trust the still-present user cookie and
 *  bounce straight back to /admin — an infinite /admin ⇄ /login loop. */
async function bffGet<T>(path: string): Promise<T> {
  const res = await fetch(path, { headers: { accept: "application/json" }, cache: "no-store" });
  if (res.status === 401) {
    await logoutAction();
    throw new Error("Session expired");
  }
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? `Request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

function qs(pairs: Record<string, string | number>): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(pairs)) {
    if (v !== "" && !(k === "page" && v === 1)) p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `?${s}` : "";
}

/* --- posts --- */

/** The Articles list's landing view (no filters, page 1) — what the URL-less
 *  /admin/articles visit resolves to, and what the login warm-up prefetches.
 *  Must stay in sync with ArticlesScreen's normalization or the prefetched
 *  entry misses. */
export function defaultPostFilters(): PostListFilters {
  return { page: 1, q: "", status: DEFAULT_STATUSES, category: "", author: "", date: "" };
}

/** Key + fetcher pair, shared by usePostsList and the next-page prefetch. */
export function postsQuery(f: PostListFilters) {
  return {
    queryKey: adminKeys.posts(f),
    queryFn: () =>
      bffGet<PostsPayload>(
        `/api/admin/posts${qs({ page: f.page, q: f.q, status: f.status, category: f.category, author: f.author, date: f.date })}`,
      ),
  };
}

export function usePostsList(f: PostListFilters) {
  return useQuery({
    ...postsQuery(f),
    // keepPreviousData: page/filter changes render the previous rows (dimmed
    // by the view) instead of unmounting the table into a skeleton.
    placeholderData: keepPreviousData,
    // Overrides the client-wide `refetchOnWindowFocus: false` (QueryProvider):
    // the row actions now branch on `status` (View vs. WordPress's draft-
    // preview link), so a post published outside our own editor — straight in
    // wp-admin — needs to stop looking Draft the moment this tab regains
    // focus, not sit stale until the next Refresh click.
    refetchOnWindowFocus: true,
  });
}

/* --- the rest (key + fetcher pairs exported for the login warm-up) --- */

export function dashboardQuery(range: DashRangeSpec = 30) {
  return {
    queryKey: adminKeys.dashboard(range),
    queryFn: () =>
      bffGet<DashboardPayload>(
        `/api/admin/dashboard${typeof range === "number" ? qs({ range }) : qs({ from: range.from, to: range.to })}`,
      ),
  };
}

export function categoriesQuery() {
  return {
    queryKey: adminKeys.categories,
    queryFn: () => bffGet<CategoriesPayload>("/api/admin/categories"),
  };
}

export function authorsQuery() {
  return {
    queryKey: adminKeys.authors,
    queryFn: () => bffGet<AuthorsPayload>("/api/admin/authors"),
  };
}

export function useDashboard(range: DashRangeSpec = 30) {
  // keepPreviousData: flipping the range control re-renders the existing chart
  // dimmed rather than dropping the whole screen back to skeletons.
  return useQuery({ ...dashboardQuery(range), placeholderData: keepPreviousData });
}

export function useProgramStats(range: DashRangeSpec = 30) {
  return useQuery({
    queryKey: adminKeys.dashboardPrograms(range),
    queryFn: () =>
      bffGet<ProgramStatsPayload>(
        `/api/admin/dashboard/programs${typeof range === "number" ? qs({ range }) : qs({ from: range.from, to: range.to })}`,
      ),
    placeholderData: keepPreviousData,
  });
}

/** One chart day's breakdown; idle until a day is picked (`d` null). */
export function useDayBreakdown(d: string | null, kind: DayKind) {
  return useQuery({
    queryKey: adminKeys.dashboardDay(d ?? "", kind),
    queryFn: () => bffGet<DayBreakdownPayload>(`/api/admin/dashboard/day${qs({ d: d ?? "", kind })}`),
    enabled: d !== null,
  });
}

export function useCategories() {
  return useQuery(categoriesQuery());
}

export function useAuthors() {
  return useQuery(authorsQuery());
}

export function usePrograms() {
  return useQuery({
    queryKey: adminKeys.programs,
    queryFn: () => bffGet<ProgramsPayload>("/api/admin/programs"),
  });
}

export type EpisodeIndexPayload = EpisodeIndexResult & { fetchedAt: number };

export function useEpisodeIndex(f: EpisodeIndexQuery) {
  return useQuery({
    queryKey: adminKeys.episodes(f),
    queryFn: () => bffGet<EpisodeIndexPayload>(`/api/admin/episodes${qs({ filter: f.filter === "none" ? "none" : "", q: f.q, page: f.page })}`),
    placeholderData: keepPreviousData,
  });
}

export function useMediaList(f: MediaListFilters) {
  return useQuery({
    queryKey: adminKeys.media(f),
    queryFn: () => bffGet<MediaPayload>(`/api/admin/media${qs({ page: f.page, q: f.q, type: f.type, per: f.perPage })}`),
    placeholderData: keepPreviousData,
    enabled: f.perPage > 0,
  });
}

export function useTagsList(f: TagListFilters) {
  return useQuery({
    queryKey: adminKeys.tags(f),
    queryFn: () => bffGet<TagsPayload>(`/api/admin/tags${qs({ page: f.page, q: f.q, sort: f.sort === "used" ? "" : f.sort })}`),
    placeholderData: keepPreviousData,
  });
}

/* --- per-page refresh --- */

/** Names kept for the screens' call sites; the server tag-busting half died
 *  with the BFF caches (A6). Retained (not deleted) because the browser-side
 *  TanStack cache still exists — Refresh forces a refetch NOW instead of
 *  waiting out staleTime. The screen key no longer has a server meaning. */
export type ScreenKey =
  | "dashboard"
  | "articles"
  | "categories"
  | "tags"
  | "programs"
  | "media"
  | "menus"
  | "episodes";

export function useScreenRefresh(_screen: ScreenKey, keys: readonly (readonly unknown[])[]) {
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    if (refreshing) return;
    setRefreshing(true);
    try {
      await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    } finally {
      setRefreshing(false);
    }
  };
  return { refreshing, refresh };
}
