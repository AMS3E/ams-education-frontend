import { redirect } from "next/navigation";
import ProfileView from "@/components/admin/ProfileView";
import { readMyStats, readProfile, type MyStats, type Profile } from "@/lib/admin/settings";
import { AdminAuthError } from "@/lib/admin/client";
import { adminTitleT } from "@/lib/admin/title";

export async function generateMetadata() {
  return adminTitleT("core.profile.pageTitle");
}

// A profile page, not a form (owner's pick "A · Dark banner", 2026-11-12):
// who you are in the program page's dark header, your numbers under it, the
// fields in Edit profile / Change password windows. The numbers come from
// afa 1.27.0's web/my-stats; null (older plugin) leaves them out.
export default async function AdminProfilePage() {
  let profile: Profile;
  let stats: MyStats | null;
  try {
    [profile, stats] = await Promise.all([readProfile(), readMyStats()]);
  } catch (e) {
    if (e instanceof AdminAuthError) redirect("/login");
    throw e;
  }
  return <ProfileView profile={profile} stats={stats} />;
}
