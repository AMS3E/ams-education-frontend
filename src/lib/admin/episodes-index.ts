// All Episodes (2026-11-13): every episode on the site with the program it
// belongs to, read through the plugin's web/episodes-index (afa 1.31.0).
// "No program" = an episode whose container no live program points at: left
// behind by a deleted program (deleting a program leaves its episodes alone on
// purpose, so an accidental delete never takes them) or never linked at all
// (325 Daily Feed episodes from 2024). A person decides what happens to them.

import { adminFetch } from "./client";

export type EpisodeFilter = "all" | "none";

export interface EpisodeIndexQuery {
  filter: EpisodeFilter;
  q: string;
  page: number;
}

export interface IndexedEpisode {
  id: number;
  title: string;
  status: string;
  /** ISO 8601 in site time. */
  date: string;
  /** Raw CMS label, e.g. "S2:E14"; "" when unset. */
  label: string;
  /** The program (movie) id; for a stand-alone TV show program, the show's
   *  own id; 0 = no program. */
  programId: number;
  programTitle: string;
  programType: "movie" | "tv_show" | "";
  /** The WordPress season it sits in ("" when none or no program). */
  season: string;
  /** Display name of the user who made it, often "Khmer | English"; "" when
   *  that user is gone or the plugin is older than afa 1.32.0. */
  author?: string;
  thumbnail: string;
  /** Public page; "" unless published. */
  permalink: string;
}

/** A program episodes can be moved into: one with an episode container. */
export interface MoveTarget {
  programId: number;
  title: string;
  status: string;
  showId: number;
}

export interface EpisodeIndexResult {
  items: IndexedEpisode[];
  total: number;
  counts: { all: number; none: number };
  page: number;
  perPage: number;
  totalPages: number;
  targets: MoveTarget[];
}

export const EPISODES_PER_PAGE = 50;

export async function readEpisodeIndex(f: EpisodeIndexQuery, token?: string): Promise<EpisodeIndexResult> {
  const { data } = await adminFetch<{
    status: string;
    data: {
      items: IndexedEpisode[];
      total: number;
      counts: { all: number; none: number };
      page: number;
      per_page: number;
      targets: MoveTarget[];
    };
  }>("/wp/v2/web/episodes-index", {
    token,
    query: { filter: f.filter, q: f.q, page: f.page, per_page: EPISODES_PER_PAGE },
  });
  const d = data.data;
  return {
    items: d.items ?? [],
    total: d.total ?? 0,
    counts: d.counts ?? { all: 0, none: 0 },
    page: d.page ?? f.page,
    perPage: d.per_page ?? EPISODES_PER_PAGE,
    totalPages: Math.max(1, Math.ceil((d.total ?? 0) / (d.per_page || EPISODES_PER_PAGE))),
    targets: d.targets ?? [],
  };
}
