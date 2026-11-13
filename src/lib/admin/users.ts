// Post authors for the article screens (the Articles list's author filter and
// the editor's Author picker). The Users and Roles screens were removed on the
// owner's call (2026-11-11); only this read remains.

import { adminFetch } from "./client";
import { fastFetch, withRestFallback } from "./fast";
import { decodeEntities } from "@/lib/api/mappers";

export interface AuthorOption {
  id: number;
  name: string;
}

/**
 * Post authors for the Articles list's author filter. Uses the default (view)
 * context — which returns only users who have published posts, id/name only —
 * so it needs NO list_users capability and works for every signed-in user.
 *
 * THROWS on failure so the BFF can report it; screens that prefer to degrade
 * to an empty filter use `listAuthors` below.
 */
export async function fetchAuthorOptions(token?: string): Promise<AuthorOption[]> {
  const { data } = await adminFetch<{ id: number; name: string }[]>("/wp/v2/users", {
    token,
    query: { per_page: 100, orderby: "name", order: "asc", _fields: "id,name" },
  });
  return (data ?? []).map((u) => ({ id: u.id, name: decodeEntities(u.name ?? "").trim() }));
}

/** The same author-filter options from the fast path. One deliberate
 *  divergence, in the deterministic direction: the fast endpoint always
 *  answers "users with a published post" — on REST that was only the
 *  answer for callers WITHOUT list_users, so the shared BFF cache entry's
 *  content depended on who happened to warm it. */
export async function fetchAuthorOptionsFast(token?: string): Promise<AuthorOption[]> {
  const body = await fastFetch<{ items: { id: number; name: string }[] }>("authors", {}, { token });
  return (body.data.items ?? []).map((u) => ({ id: u.id, name: decodeEntities(u.name ?? "").trim() }));
}

/** The read the BFF should call: fast path first, WP REST if unavailable. */
export function readAuthorOptions(token?: string): Promise<AuthorOption[]> {
  return withRestFallback(
    "authors",
    () => fetchAuthorOptionsFast(token),
    () => fetchAuthorOptions(token),
  );
}

/** `readAuthorOptions`, degraded: any failure is an empty list. Used by the
 *  article editor pages, which fetch authors server-side during render and
 *  would rather show no picker than fail the whole screen — so this needs the
 *  fast-path-first read, not the REST-only one: plain `/wp/v2/users` 403s
 *  pre-PHP for non-`list_users` callers on this host (docs/project-context.md
 *  §3), which silently emptied the Author row in production while it worked
 *  from local without ever raising anything to explain the gap. */
export async function listAuthors(token?: string): Promise<AuthorOption[]> {
  try {
    return await readAuthorOptions(token);
  } catch {
    return [];
  }
}
