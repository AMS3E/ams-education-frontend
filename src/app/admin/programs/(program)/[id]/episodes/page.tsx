import { redirect } from "next/navigation";
import { adminTitleT } from "@/lib/admin/title";

export async function generateMetadata() {
  return adminTitleT("common.episodes");
}

// The Episodes tab is gone: episodes sit on the program page itself, under
// its header (2026-11-05). Old links and bookmarks land there.
export default async function ProgramEpisodesRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/admin/programs/${encodeURIComponent(id)}`);
}
