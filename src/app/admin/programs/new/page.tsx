import { permanentRedirect } from "next/navigation";

// Retired (2026-11-12): "New program" is a dialog over the Programs list
// (NewProgramDialog). This address forwards there so old bookmarks and links
// keep working.
export default function AdminNewProgramMoved() {
  permanentRedirect("/admin/programs");
}
