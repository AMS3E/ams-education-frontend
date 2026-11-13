import { HeroSkeleton, EpisodesSkeleton } from "@/components/admin/programs/ProgramSkeleton";

// Shown the instant a program is clicked, before the [id] layout has read the
// program from WordPress. It sits ABOVE that layout (a route group's loading
// wraps the group's children), so the click no longer waits on the server
// with nothing happening — and Link can prefetch it. The group exists only to
// hold this file: it does not change any URL.
export default function ProgramLoading() {
  return (
    <div>
      <HeroSkeleton />
      <EpisodesSkeleton />
    </div>
  );
}
