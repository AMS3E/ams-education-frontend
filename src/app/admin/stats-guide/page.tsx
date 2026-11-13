import { permanentRedirect } from "next/navigation";

// The stats cheat sheet moved into the Docs (owner, 2026-11-12). Old links and
// bookmarks land on the same page there.
export default function AdminStatsGuidePage() {
  permanentRedirect("/admin/docs/stats");
}
