import AllEpisodesScreen from "@/components/admin/programs/AllEpisodesScreen";
import { adminTitleT } from "@/lib/admin/title";

export async function generateMetadata() {
  return adminTitleT("programs.allEpisodes");
}

// Programs › All episodes (2026-11-13): every episode on the site, with a
// "No program" filter for the ones nothing lists any more. Client-first like
// the other converted screens (fetches through /api/admin/episodes); WordPress
// enforces the episode capabilities on every read and write.
export default function AdminAllEpisodesPage() {
  return <AllEpisodesScreen />;
}
