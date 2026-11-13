import CategoriesScreen from "@/components/admin/articles/CategoriesScreen";
import { adminTitleT } from "@/lib/admin/title";

export async function generateMetadata() {
  return adminTitleT("common.categories");
}

// Client-first since the TanStack Query migration: the manager fetches through
// the /api/admin/categories BFF and caches in the browser.
export default function AdminCategoriesPage() {
  return (
    <CategoriesScreen />
  );
}
