import { redirect } from "next/navigation";
import { css } from "@/styled-system/css";
import { ac } from "@/components/admin/tokens";
import ComponentLibrary from "@/components/admin/library/ComponentLibrary";
import { getSession, can } from "@/lib/auth/session";
import { adminTitle } from "@/lib/admin/title";

export const metadata = adminTitle("Component library");

// The component library (owner, 2026-11-12): every shared admin building
// block on one page, drawn with the REAL components so it can never drift
// from the screens. Hidden on purpose: no sidebar entry, reached by typing
// /admin/components. Admins only (manage_options, the Settings gate). It only
// displays; nothing on it writes to WordPress.
export default async function AdminComponentsPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  if (!can(session.user, "manage_options")) {
    return (
      <div className={css({ padding: "20px 22px" })}>
        <h1 className={css({ fontSize: "20px", fontWeight: 600 })}>Component library</h1>
        <p className={css({ fontSize: "13px", marginTop: "8px" })} style={{ color: ac.muted }}>
          Your account doesn&rsquo;t have permission to open this page.
        </p>
      </div>
    );
  }

  return <ComponentLibrary />;
}
