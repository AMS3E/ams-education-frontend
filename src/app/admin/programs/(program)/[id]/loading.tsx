import { EpisodesSkeleton } from "@/components/admin/programs/ProgramSkeleton";

// Under the real header (the [id] layout stays mounted): just the episode
// cards pulse while the list loads.
export default function ProgramEpisodesLoading() {
  return <EpisodesSkeleton />;
}
