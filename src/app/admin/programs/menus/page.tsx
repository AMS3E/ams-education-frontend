import { redirect } from "next/navigation";
import { css } from "@/styled-system/css";
import { ac } from "@/components/admin/tokens";
import MenusScreen from "@/components/admin/menus/MenusScreen";
import { getSession, can } from "@/lib/auth/session";
import { adminTitleT } from "@/lib/admin/title";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() {
  return adminTitleT("programs.menus");
}

// Programs › Menus (was /admin/menus until 2026-11-10, which now
// forwards here) — the row of program icons under the public site's header,
// which is a WordPress nav menu. Client-first like
// every converted screen (fetches through /api/admin/menus). The shell runs
// the capability gate off the session cookie; WordPress enforces
// edit_theme_options on every write regardless, and the screen reports that
// refusal if a role somehow gets this far.
export default async function AdminProgramMenusPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  // manage_options stands in for edit_theme_options, which the login payload
  // does not carry — see the note in nav.ts (and ProgramsTabs, same gate).
  if (!can(session.user, "manage_options")) {
    const t = await getT();
    return (
      <div className={css({ padding: "20px 22px" })}>
        <h1 className={css({ fontSize: "20px", fontWeight: 600 })}>{t("programs.menus")}</h1>
        <p className={css({ fontSize: "13px", marginTop: "8px" })} style={{ color: ac.muted }}>
          {t("programs.menuNoPermission")}
        </p>
      </div>
    );
  }

  return <MenusScreen />;
}
