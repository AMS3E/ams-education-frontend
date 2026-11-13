import MediaScreen from "@/components/admin/media/MediaScreen";
import { adminTitleT } from "@/lib/admin/title";

export async function generateMetadata() {
  return adminTitleT("common.media");
}

// Client-first since the TanStack Query migration: the screen fetches through
// the /api/admin/media BFF and caches in the browser.
export default function AdminMediaPage() {
  return <MediaScreen />;
}
