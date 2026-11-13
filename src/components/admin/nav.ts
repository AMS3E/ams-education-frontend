import type { IconName } from "./icons";
import type { MessageKey } from "@/lib/i18n";

// The admin's menu, in one place. The sidebar draws it.

export interface NavItem {
  /** Phrasebook key of the item's name (lib/i18n), drawn as t(labelKey). */
  labelKey: MessageKey;
  href: string;
  icon: IconName;
  /** Extra path prefixes that should also light this item (e.g. the editor). */
  also?: string[];
  /** WordPress capability required to see this item; omit for always-on. */
  cap?: string;
}

export interface NavGroup {
  /** Section heading, small and plain. `null` = no heading (Dashboard sits
   *  alone at the top, as in the approved design). */
  title: string | null;
  items: NavItem[];
}

// Capability-aware nav. The admin-only items carry the WordPress capability that
// gates them (see ams_afa_login_caps): Settings needs manage_options. The
// layout resolves the real session and passes `capabilities` down, so an item drops out for anyone who lacks its cap — and a group whose
// every item is filtered out disappears with them.
export const NAV_GROUPS: NavGroup[] = [
  {
    title: null,
    items: [{ labelKey: "nav.dashboard", href: "/admin", icon: "dashboard" }],
  },
  // NO headings since 2026-11-10 (owner: "just 1 list of menu"). The groups
  // stay, because a group whose items are all gated away disappears with
  // them; they simply draw no "Content" / "Site" label any more.
  {
    title: null,
    items: [
      { labelKey: "nav.articles", href: "/admin/articles", icon: "articles" },
      { labelKey: "nav.programs", href: "/admin/programs", icon: "programs" },
      { labelKey: "nav.media", href: "/admin/media", icon: "media" },
    ],
  },
  {
    title: null,
    items: [
      // NO "Menus" entry since 2026-11-10 (owner): the only menu it edited is
      // the program-icon strip, so it became the "Menus" tab of Programs
      // (/admin/programs/menus; /admin/menus forwards there). Its gate moved
      // with it: the capability WordPress enforces on those writes is
      // edit_theme_options, but the login payload only carries the curated
      // allow-list in ams_afa_login_caps(), which does not include it, so
      // manage_options stands in (every real admin has both). See ProgramsTabs.
      // NO "SEO" entry, on the owner's call (2026-08-12): the Yoast metabox
      // under the article covers the day-to-day, so the standalone workbench
      // came out of the nav. The screens still exist at /admin/seo — put the
      // item back here the day a bulk SEO pass is actually wanted.
      // NO "Users" entry since 2026-11-11 (owner): the Users and Roles
      // screens were removed; people and roles are managed in wp-admin.
      // { labelKey: "nav.settings", href: "/admin/settings", icon: "settings", cap: "manage_options" },
    ],
  },
];

/** Does `item` own `pathname`? Dashboard is the index, so it matches exactly;
 *  every other item owns its subtree (/admin/articles/123 keeps Articles lit). */
export function navItemOwns(item: { href: string; also?: string[] }, pathname: string): boolean {
  if (item.href === "/admin") return pathname === "/admin";
  if (pathname === item.href || pathname.startsWith(item.href + "/")) return true;
  return (item.also ?? []).some((p) => pathname.startsWith(p));
}
