"use server";

// Server Actions for the taxonomy managers, settings, profile, post trash,
// user creation, and media item writes. Clients call these then invalidate
// their TanStack queries — the BFF reads are uncached since A6, so the next
// fetch sees the write with no tag choreography. Only PUBLIC-site tags
// (articles, featured-program) are still busted here.

import { redirect } from "next/navigation";
import { revalidateTag } from "next/cache";
import { adminFetch, AdminAuthError, AdminApiError } from "./client";
import { safeTag } from "@/lib/api/client";
import { decodeEntities } from "@/lib/api/mappers";
import { updateSettings, updateProfile, readProfile, type SettingsWrite, type ProfileWrite } from "./settings";
import { updateMediaAlt, deleteMediaItem } from "./media";
import { getT } from "@/lib/i18n/server";
import type { MessageKey } from "@/lib/i18n";

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: number;
}

/** Map a thrown error to a result — but let an expired session redirect.
 *  `key`: the message in the reader's language; `raw` (WordPress's own words,
 *  see wpMessage) wins over it when non-empty. */
async function fail(e: unknown, key: MessageKey, raw = ""): Promise<ActionResult> {
  if (e instanceof AdminAuthError) redirect("/login");
  const t = await getT();
  return { ok: false, error: e instanceof AdminApiError ? raw || t(key) : t("core.err.generic") };
}

/** WordPress's own error message out of an AdminApiError body ("Sorry, that
 *  username already exists!" beats a generic "couldn't create"). */
function wpMessage(e: unknown): string {
  if (!(e instanceof AdminApiError)) return "";
  try {
    const parsed = JSON.parse(e.detail) as { message?: string };
    return typeof parsed.message === "string" ? parsed.message : "";
  } catch {
    return "";
  }
}

/* --- categories --- */

export async function createCategory(name: string, parent = 0): Promise<ActionResult> {
  const n = name.trim();
  if (!n) return { ok: false, error: (await getT())("core.cat.nameRequired") };
  try {
    const { data } = await adminFetch<{ id: number }>("/wp/v2/categories", { method: "POST", body: { name: n, parent } });
    return { ok: true, id: data.id };
  } catch (e) {
    return fail(e, "core.cat.createFailed");
  }
}

/** Another category with this name under `parent` (case-insensitive), or null.
 *
 *  MEASURED 2026-11-05 (practice WordPress): WordPress refuses a duplicate name
 *  at the same level when CREATING, but NOT when renaming (or re-parenting) —
 *  renaming "B" to its sibling "A" answered 200 and left two "A"s side by side.
 *  So rename and move check first, through the term search (not blocked). */
async function siblingNamed(name: string, parent: number, excludeId: number): Promise<string | null> {
  const { data } = await adminFetch<{ id: number; name: string; parent: number }[]>("/wp/v2/categories", {
    query: { search: name, per_page: 100, _fields: "id,name,parent" },
  });
  const hit = (data ?? []).find(
    (c) => c.id !== excludeId && c.parent === parent && decodeEntities(c.name).trim().toLowerCase() === name.trim().toLowerCase(),
  );
  return hit ? decodeEntities(hit.name).trim() : null;
}

export async function renameCategory(id: number, name: string): Promise<ActionResult> {
  const n = name.trim();
  if (!n) return { ok: false, error: (await getT())("core.cat.nameRequired") };
  try {
    const { data: me } = await adminFetch<{ parent: number }>(`/wp/v2/categories/${id}`, { query: { _fields: "parent" } });
    const clash = await siblingNamed(n, me.parent, id);
    if (clash) return { ok: false, error: (await getT())("core.cat.renameClash", { name: clash }) };
    await adminFetch(`/wp/v2/categories/${id}`, { method: "POST", body: { name: n } });
    return { ok: true };
  } catch (e) {
    return fail(e, "core.cat.renameFailed");
  }
}

/** Re-parent a term. `parent` 0 promotes it to top level. Children move WITH
 *  it — the tree is stored as parent pointers, so nothing else is rewritten.
 *
 *  MEASURED (2026-08-05, live): a cycle is NOT refused. Moving a term under
 *  its own descendant — or under itself — answers 200 and silently stores
 *  parent=0 instead (wp_check_term_hierarchy_for_loops coerces). So the
 *  taxonomy can never be corrupted into an unreachable loop, but the write
 *  would look like it worked while quietly promoting the term to top level.
 *  That is why the Move picker hides a term's own descendants: the guard is
 *  for the user's expectations, not for the data. */
export async function setCategoryParent(id: number, parent: number): Promise<ActionResult> {
  if (id === parent) return { ok: false, error: (await getT())("core.cat.ownParent") };
  try {
    const { data: me } = await adminFetch<{ name: string }>(`/wp/v2/categories/${id}`, { query: { _fields: "name" } });
    const clash = await siblingNamed(decodeEntities(me.name), parent, id);
    if (clash) return { ok: false, error: (await getT())("core.cat.moveClash", { name: clash }) };
    await adminFetch(`/wp/v2/categories/${id}`, { method: "POST", body: { parent } });
    return { ok: true };
  } catch (e) {
    return fail(e, "core.cat.moveFailed", wpMessage(e));
  }
}

export async function deleteCategory(id: number): Promise<ActionResult> {
  try {
    await adminFetch(`/wp/v2/categories/${id}`, { method: "DELETE", query: { force: true } });
    return { ok: true };
  } catch (e) {
    return fail(e, "core.cat.deleteFailed");
  }
}

/* --- tags --- */

export async function createTag(name: string): Promise<ActionResult> {
  const n = name.trim();
  if (!n) return { ok: false, error: (await getT())("core.tag.nameRequired") };
  try {
    const { data } = await adminFetch<{ id: number }>("/wp/v2/tags", { method: "POST", body: { name: n } });
    return { ok: true, id: data.id };
  } catch (e) {
    return fail(e, "core.tag.createFailed");
  }
}

/** Renaming a term never changes its slug (measured on categories,
 *  project-context §2), so a tag's web address stays put.
 *
 *  MEASURED 2026-11-05 (practice WordPress): renaming a tag to a name ANOTHER
 *  tag already has is NOT refused — WordPress answers 200 and the site then has
 *  two identical-looking tags (creating a duplicate IS refused). So the name is
 *  checked first, case-insensitively, through the term search (which is not
 *  blocked like post search). */
export async function renameTag(id: number, name: string): Promise<ActionResult> {
  const n = name.trim();
  if (!n) return { ok: false, error: (await getT())("core.tag.nameRequired") };
  try {
    const { data: same } = await adminFetch<{ id: number; name: string }[]>("/wp/v2/tags", {
      query: { search: n, per_page: 100, _fields: "id,name" },
    });
    const clash = (same ?? []).find((t) => t.id !== id && decodeEntities(t.name).trim().toLowerCase() === n.toLowerCase());
    if (clash) return { ok: false, error: (await getT())("core.tag.renameClash", { name: decodeEntities(clash.name).trim() }) };
    await adminFetch(`/wp/v2/tags/${id}`, { method: "POST", body: { name: n } });
    return { ok: true };
  } catch (e) {
    return fail(e, "core.tag.renameFailed");
  }
}

export async function deleteTag(id: number): Promise<ActionResult> {
  try {
    await adminFetch(`/wp/v2/tags/${id}`, { method: "DELETE", query: { force: true } });
    return { ok: true };
  } catch (e) {
    return fail(e, "core.tag.deleteFailed");
  }
}

/* --- settings / profile --- */

export async function saveSettings(patch: SettingsWrite): Promise<ActionResult> {
  try {
    await updateSettings(patch);
    return { ok: true };
  } catch (e) {
    return fail(e, "core.settings.saveFailed");
  }
}

export async function saveProfile(patch: ProfileWrite): Promise<ActionResult> {
  try {
    await updateProfile(patch);
    return { ok: true };
  } catch (e) {
    return fail(e, "core.profile.saveFailed");
  }
}

/** Point the signed-in account at an uploaded image (0 clears it). Its own
 *  action, outside saveProfile, because the picture applies the moment the
 *  upload finishes rather than waiting for Save — see ProfileView. */
export async function setMyAvatar(attachmentId: number): Promise<ActionResult> {
  try {
    await updateProfile({ ams_avatar: { id: attachmentId } });
    return { ok: true };
  } catch (e) {
    return fail(e, "core.profile.pictureUpdateFailed");
  }
}

/** The sidebar account chip's picture and role, fresh from WordPress. Its own
 *  tiny action (not readProfile exposed wholesale) because the chip mounts on
 *  EVERY admin page: it should carry two strings, and a failure must stay
 *  silent — initials + the login-time role are the designed fallback, and a
 *  decorative fetch must never bounce the app to /login.
 *
 *  The role rides along because the layout's copy comes from the session cookie
 *  written once at login: a role added in wp-admin afterwards would otherwise
 *  stay invisible until the next login. */
export async function fetchMyChip(): Promise<{ url: string | null; roleLabel: string | null }> {
  try {
    const profile = await readProfile();
    return { url: profile.avatar?.url ?? null, roleLabel: profile.roleLabel };
  } catch {
    return { url: null, roleLabel: null };
  }
}

/* --- featured program (homepage banner) --- */

/** Set the homepage banner through the plugin's write endpoint (≥1.7.4,
 *  manage_options). movieId 0 hides the banner; bgImageId 0 falls back to the
 *  movie's own backdrop. The plugin pings production's featured-program tag
 *  itself; the local revalidate covers this deployment too. */
export async function saveFeaturedProgram(movieId: number, bgImageId: number): Promise<ActionResult> {
  try {
    await adminFetch("/wp/v2/web/featured-program", {
      method: "POST",
      body: { movie_id: movieId, bg_image: bgImageId },
    });
    revalidateTag("featured-program", "max");
    return { ok: true };
  } catch (e) {
    return fail(e, "core.settings.bannerSaveFailed");
  }
}

/* --- media --- */

export async function saveMediaAlt(id: number, alt: string): Promise<ActionResult> {
  try {
    await updateMediaAlt(id, alt.trim());
    return { ok: true };
  } catch (e) {
    return fail(e, "core.media.altSaveFailed");
  }
}

/** PERMANENT — attachments have no trash over REST. The UI confirms first. */
export async function deleteMedia(id: number): Promise<ActionResult> {
  try {
    await deleteMediaItem(id);
    return { ok: true };
  } catch (e) {
    return fail(e, "core.media.deleteFailed");
  }
}

/* --- post trash --- */

/** `liveSlug`: the slug of a PUBLISHED post being trashed. Its own page, the
 *  homepage and the day tabs listed it, so they are refreshed along with the
 *  article lists (2026-09-16 — before, only "articles" was, and the trashed
 *  article kept its public page until the cache window lapsed). Categories
 *  are not known here; their lists re-read within their own window. */
export async function trashPost(id: number, liveSlug?: string): Promise<ActionResult> {
  try {
    await adminFetch(`/wp/v2/posts/${id}`, { method: "DELETE" }); // to trash (not force)
    revalidateTag("articles", "max"); // public lists (a published post may have vanished)
    if (liveSlug) {
      revalidateTag("home", "max");
      revalidateTag("daily-events", "max");
      revalidateTag(safeTag(`article:${liveSlug}`), "max");
    }
    return { ok: true };
  } catch (e) {
    return fail(e, "core.post.trashFailed");
  }
}
