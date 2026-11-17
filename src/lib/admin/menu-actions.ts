"use server";

// Server Actions for the Menus screen: edit (name / link / icon), reorder,
// add and remove items of a WordPress nav menu.
//
// These write the SAME menu the old WordPress theme renders, so a change here
// changes both sites. Writes go to core REST as the logged-in user (the
// standing decision — the fast path stays read-only); WordPress enforces
// edit_theme_options itself, and a 403 is reported as the capability wall it
// is rather than a generic failure.
//
// The public site's copy of this menu is ISR-cached under the "menu" tag, so
// every successful write busts it — otherwise an editor's reorder would not
// show up until the revalidate window expired. The WordPress site's copy is
// AMS Cache's saved pages, every one of which carries the strip in its
// header: each successful write empties that store too (ams-frontend-api
// 1.25.0 web/cache/flush), after the reply, so the editor never waits on it.

import { redirect } from "next/navigation";
import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { adminFetch, AdminAuthError, AdminApiError } from "./client";
// A VALUE import, not a type re-export: `export type { … }` from a "use server"
// file crashes every action in it at dev runtime with an opaque digest 500.
import { ICON_DEFAULTS } from "./menus";
import { PROGRAM_POST_TYPE } from "./constants";
import { getT } from "@/lib/i18n/server";
import type { Translate } from "@/lib/i18n";

export interface ActionResult {
  ok: boolean;
  error?: string;
  id?: number;
}

function fail(e: unknown, msg: string, t: Translate): ActionResult {
  if (e instanceof AdminAuthError) redirect("/login");
  if (e instanceof AdminApiError && e.status === 403) {
    return { ok: false, error: t("programs.errMenuRole") };
  }
  if (e instanceof AdminApiError) {
    try {
      const parsed = JSON.parse(e.detail) as { message?: string };
      if (typeof parsed.message === "string" && parsed.message) return { ok: false, error: parsed.message };
    } catch {
      /* fall through to the caller's message */
    }
  }
  return { ok: false, error: msg };
}

/**
 * Where an item points: a PROGRAM (tied by post id, the way wp-admin's Menus
 * screen adds one from its Movies box) or a typed address.
 *
 * Tied is what the dashboard's program picker makes, because it never goes
 * stale: WordPress works the address out from the program each time the menu
 * is drawn, so renaming the program's address cannot break the strip. The
 * public Next site follows the same tie (navigation.ts resolves `object_id`
 * through the program registry), since pub-menu returns an EMPTY url for such
 * an item: WordPress stores no address on it.
 */
export type MenuLink = { program: number } | { url: string };

/** The REST fields for a link, or an error message. Switching a tied item to
 *  a typed link needs only type + url: wp_update_nav_menu_item resets object
 *  and object_id for `custom` itself. */
function linkFields(link: MenuLink, t: Translate): Record<string, unknown> | string {
  if ("program" in link) {
    const id = Number.isFinite(link.program) ? Math.trunc(link.program) : 0;
    if (id <= 0) return t("programs.errChooseProgram");
    return { type: "post_type", object: PROGRAM_POST_TYPE, object_id: id };
  }
  const u = link.url.trim();
  if (!u) return t("programs.errEnterLink");
  return { type: "custom", url: u };
}

/** Every successful menu write invalidates the public site's cached copy. */
function bustPublicMenu() {
  revalidateTag("menu", "max");
  // The WordPress site (owner report 2026-11-11: a menu change needed a manual
  // "Clear Cache" in wp-admin). One flush per change: a reorder of 15 cards is
  // ONE action, so one flush. Runs after the reply (Next's after(), which may
  // still read the session cookie in a Server Function). A plugin older than
  // 1.25.0 answers 404; that is logged, never shown, and the old manual button
  // still works.
  after(async () => {
    try {
      await adminFetch("/wp/v2/web/cache/flush", { method: "POST" });
    } catch (e) {
      const why = e instanceof AdminApiError ? `${e.status} ${e.detail.slice(0, 120)}` : e instanceof Error ? e.message : String(e);
      console.warn(`[menus] AMS Cache flush after a menu change failed: ${why}`);
    }
  });
}

/**
 * Save an item's edits in ONE write: name, link and/or icon — whichever the
 * edit drawer changed (each field is optional; an empty change is a no-op).
 * One POST instead of three matters here: a WP REST write costs ~4s on this
 * host (project-context §3).
 *
 * THE ICON is the item's FEATURED IMAGE — `_thumbnail_id` — not a
 * `_menu_item_*` key. That was measured on live, and it is the reason icons
 * were read-only until ams-frontend-api 1.7.6: core REST answered `meta: {}`
 * for nav_menu_item and refused the write. The plugin now registers the key
 * for that post type alone, behind an edit_theme_options auth callback.
 *
 * `icon.id = 0` clears the icon. On the PUBLIC strip that hides the item,
 * because a row with no icon has nothing to render — the drawer says so.
 *
 * The three companion values come from the item rather than a re-fetch: an
 * item that already has an icon keeps its own rendition and label placement,
 * while one that never had one (anything added from this screen) gets the
 * defaults every existing row carries. WordPress rejects an unknown size on
 * its side too, falling back to `full`.
 */
export async function updateMenuItem(
  id: number,
  change: {
    label?: string;
    link?: MenuLink;
    icon?: { id: number; size?: string; type?: string; titlePosition?: string };
  },
): Promise<ActionResult> {
  const t = await getT();
  const body: Record<string, unknown> = {};
  if (change.label !== undefined) {
    const title = change.label.trim();
    if (!title) return { ok: false, error: t("programs.errEnterName") };
    body.title = title;
  }
  if (change.link) {
    const fields = linkFields(change.link, t);
    if (typeof fields === "string") return { ok: false, error: fields };
    Object.assign(body, fields);
  }
  if (change.icon) {
    const iconId = Number.isFinite(change.icon.id) && change.icon.id > 0 ? Math.trunc(change.icon.id) : 0;
    body.meta = {
      _thumbnail_id: iconId,
      _menu_item_image_size: change.icon.size || ICON_DEFAULTS.size,
      _menu_item_image_type: change.icon.type || ICON_DEFAULTS.type,
      _menu_item_image_title_position: change.icon.titlePosition || ICON_DEFAULTS.titlePosition,
    };
  }
  if (Object.keys(body).length === 0) return { ok: true };
  try {
    await adminFetch(`/wp/v2/menu-items/${id}`, { method: "POST", body });
    bustPublicMenu();
    return { ok: true };
  } catch (e) {
    return fail(e, t("programs.itemSaveFailed"), t);
  }
}

/**
 * Write the new ordering.
 *
 * `menu_order` is 1-based, and WordPress does NOT renumber siblings for you —
 * two items sharing an order fall back to id order, which reads as a random
 * swap to whoever just moved something. So positions are absolute 1..n, and
 * the SCREEN sends only the rows whose position actually changed: moving one
 * item one place is 2 writes rather than 14, and each of these is a ~1s WP
 * REST call that blocks the row actions while it runs.
 *
 * Sequential on purpose — firing a dozen writes in parallel at a host that has
 * IP-banned this project before is not worth the saved seconds.
 */
export async function reorderMenuItems(updates: { id: number; order: number }[]): Promise<ActionResult> {
  if (!updates.length) return { ok: true };
  const t = await getT();
  try {
    for (const u of updates) {
      await adminFetch(`/wp/v2/menu-items/${u.id}`, { method: "POST", body: { menu_order: u.order } });
    }
    bustPublicMenu();
    return { ok: true };
  } catch (e) {
    return fail(e, t("programs.errOrderPartial"), t);
  }
}

/**
 * Add an item to the END of a menu.
 *
 * `position` is not optional in practice: WordPress's menu-items controller
 * defaults menu_order to 1, so an item created without one jumps to the FRONT
 * of the menu (measured — a test item landed ahead of ស្ថាបត្យកម្មសកល in the
 * live strip). The screen passes one past the HIGHEST position number in the
 * menu (not the item count: removals leave gaps, 2026-11-17) so a new entry
 * appends where the person adding it expects.
 */
export async function addMenuItem(menuId: number, label: string, link: MenuLink, position?: number): Promise<ActionResult> {
  const t = await getT();
  const title = label.trim();
  if (!title) return { ok: false, error: t("programs.errEnterName") };
  const fields = linkFields(link, t);
  if (typeof fields === "string") return { ok: false, error: fields };
  try {
    const { data } = await adminFetch<{ id: number }>("/wp/v2/menu-items", {
      method: "POST",
      // The items made before 2026-11-10 are all `custom` (typed addresses);
      // the picker now ties new ones to the program instead (see MenuLink).
      body: {
        title,
        ...fields,
        menus: menuId,
        status: "publish",
        menu_order: position && position > 0 ? position : 1,
      },
    });
    bustPublicMenu();
    return { ok: true, id: data.id };
  } catch (e) {
    return fail(e, t("programs.itemAddFailed"), t);
  }
}

/** PERMANENT: menu items have no trash worth using — WordPress leaves a
 *  trashed item in the menu structure. force=true removes it outright. */
export async function deleteMenuItem(id: number): Promise<ActionResult> {
  const t = await getT();
  try {
    await adminFetch(`/wp/v2/menu-items/${id}`, { method: "DELETE", query: { force: true } });
    bustPublicMenu();
    return { ok: true };
  } catch (e) {
    return fail(e, t("programs.itemRemoveFailed"), t);
  }
}
