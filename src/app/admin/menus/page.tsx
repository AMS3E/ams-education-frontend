import { permanentRedirect } from "next/navigation";

// Moved (owner, 2026-11-10): Menus is now a tab of Programs. This
// address forwards there so old bookmarks and links keep working.
export default function AdminMenusMoved() {
  permanentRedirect("/admin/programs/menus");
}
