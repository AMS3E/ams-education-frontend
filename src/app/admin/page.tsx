import { redirect } from "next/navigation";
import DashboardScreen from "@/components/admin/DashboardScreen";
import { getSession } from "@/lib/auth/session";
import { adminTitleT } from "@/lib/admin/title";
import { greetingName } from "@/lib/admin/greeting-name";

export async function generateMetadata() {
  return adminTitleT("nav.dashboard");
}

// Client-first since the TanStack Query migration: the screen fetches through
// /api/admin/dashboard and caches in the browser. This shell only resolves
// the greeting name from the session cookie (no WordPress round trip).
export default async function AdminDashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  // Titles dropped, the English half preferred (see greeting-name.ts).
  return <DashboardScreen firstName={greetingName(session.user.name) || session.user.name} />;
}
