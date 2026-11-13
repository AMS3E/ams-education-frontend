// Tag read layer. 5.5k tags → search-first, paginated, most-used first.

import { adminFetch } from "./client";
import { fastFetch, withRestFallback } from "./fast";
import { decodeEntities } from "@/lib/api/mappers";

interface RawTag {
  id: number;
  name: string;
  slug: string;
  count: number;
}

export interface TagItem {
  id: number;
  name: string;
  slug: string;
  count: number;
}

import type { TagSort } from "./constants";

export interface TagListResult {
  items: TagItem[];
  total: number;
  totalPages: number;
  page: number;
}

/** `token` = explicit session token from the BFF route; omitted, the cookie
 *  is read here. */
export async function listTags(params: TagListParams = {}, token?: string): Promise<TagListResult> {
  const page = Math.max(1, params.page ?? 1);
  const search = params.search?.trim();
  const sort = params.sort ?? "used";
  const { data, total, totalPages } = await adminFetch<RawTag[]>("/wp/v2/tags", {
    token,
    query: {
      page,
      per_page: params.perPage ?? 20,
      search,
      orderby: sort === "name" ? "name" : "count",
      order: sort === "used" ? "desc" : "asc",
      _fields: "id,name,slug,count",
    },
  });
  return {
    items: (data ?? []).map((t) => ({ id: t.id, name: decodeEntities(t.name).trim(), slug: t.slug, count: t.count })),
    total,
    totalPages,
    page,
  };
}

type TagListParams = { page?: number; perPage?: number; search?: string; sort?: TagSort };

/** The same page of tags from the fast path — same row shape, same mapping. */
export async function listTagsFast(params: TagListParams = {}, token?: string): Promise<TagListResult> {
  const body = await fastFetch<{ items: RawTag[]; total: number; totalPages: number; page: number }>(
    "tags",
    {
      page: Math.max(1, params.page ?? 1),
      per_page: params.perPage ?? 20,
      q: params.search?.trim(),
    },
    { token },
  );
  const data = body.data;
  return {
    items: (data.items ?? []).map((t) => ({ id: t.id, name: decodeEntities(t.name).trim(), slug: t.slug, count: t.count })),
    total: data.total,
    totalPages: data.totalPages,
    page: data.page,
  };
}

/** The read the BFF should call: fast path first, WP REST if unavailable.
 *
 *  A–Z and least-used go STRAIGHT to WP REST (~4s): fast.php's `tags`
 *  resource only knows most-used order, and it drops parameters it does not
 *  know rather than refusing them — sending it a sort would return a
 *  plausible, wrong list (project-context §4, "version drift is silent"). */
export function readTags(params: TagListParams = {}, token?: string): Promise<TagListResult> {
  if (params.sort && params.sort !== "used") return listTags(params, token);
  return withRestFallback(
    "tags",
    () => listTagsFast(params, token),
    () => listTags(params, token),
  );
}
