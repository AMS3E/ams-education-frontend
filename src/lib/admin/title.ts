import type { Metadata } from "next";
import { SITE_NAME } from "@/components/admin/brand";

// Browser-tab titles for the admin (owner, 2026-11-10): the page first, so a
// narrow tab still shows which page it is, then "AMS Infotainment Admin" —
// "Articles - AMS Infotainment Admin". A plain hyphen, by the owner's choice.
// `absolute`, so the public site's "%s — AMS Infotainment" template does not
// wrap it. PORTING: follows SITE_NAME in brand.tsx, nothing to change here.

/** "AMS Infotainment Admin": the admin's name in a tab. */
export const ADMIN_TITLE = `${SITE_NAME} Admin`;

/** A page's metadata title: "Articles - AMS Infotainment Admin". */
export function adminTitle(page: string): Metadata {
  return { title: { absolute: `${page} - ${ADMIN_TITLE}` } };
}

/** The same, in the reader's language (2026-11-12): use as
 *    export async function generateMetadata() { return adminTitleT("nav.articles"); }
 *  in place of `export const metadata = adminTitle("Articles")`. */
export async function adminTitleT(key: import("@/lib/i18n").MessageKey): Promise<Metadata> {
  const { getT } = await import("@/lib/i18n/server");
  return adminTitle((await getT())(key));
}
