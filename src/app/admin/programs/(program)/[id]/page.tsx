import { notFound, redirect } from "next/navigation";
import EpisodesList from "@/components/admin/programs/EpisodesList";
import { readProgramForEdit, readShowEpisodes, readShowSeasons, type AdminEpisode, type ShowSeasons } from "@/lib/admin/program-edit";
import { AdminAuthError } from "@/lib/admin/client";
import { adminTitleT } from "@/lib/admin/title";

export async function generateMetadata() {
  return adminTitleT("programs.editProgram");
}

// The program page's body: the Episodes section under the header the [id]
// layout draws (2026-11-05 — one page instead of Details | Episodes tabs).
// It streams in behind the layout: this segment's loading.tsx shows episode
// rows while WordPress answers. The program is read again here (the layout's
// copy isn't reachable from a server page; React cache() makes it free) to
// resolve the linked tv_show — a movie-program's episodes hang off its
// _khi_tv_show_id. A movie without one gets the create-collection flow.
// The show's WordPress seasons are read next to the episodes (afa 1.26.0):
// the tabs follow them, not the "S2:E14" labels (Daily Feed: 12 month seasons,
// labels that only say S1/S2). null = older plugin, tabs go by the label.
export default async function ProgramPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const programId = Number(id);
  if (!Number.isInteger(programId) || programId <= 0) notFound();

  let program;
  let episodes: AdminEpisode[] = [];
  let seasons: ShowSeasons | null = null;
  try {
    program = await readProgramForEdit(programId);
    if (program?.showId) {
      [episodes, seasons] = await Promise.all([readShowEpisodes(program.showId), readShowSeasons(program.showId)]);
    }
  } catch (e) {
    if (e instanceof AdminAuthError) redirect("/login");
    throw e;
  }
  if (!program) notFound();

  const byEpisode = seasons?.byEpisode;
  const placed = byEpisode ? episodes.map((e) => ({ ...e, seasonIndex: byEpisode.get(e.id) ?? -1 })) : episodes;
  return <EpisodesList episodes={placed} seasons={seasons?.seasons ?? null} linked={program.showId > 0} programId={program.id} programTitle={program.title} />;
}
