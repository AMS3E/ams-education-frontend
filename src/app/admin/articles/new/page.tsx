import { redirect } from "next/navigation";
import ArticleEditor from "@/components/admin/articles/ArticleEditor";
import { readCategories, type CategoryNode } from "@/lib/admin/categories";
import { listPostTemplates, type PostTemplate } from "@/lib/admin/post-edit";
import { listAuthors, type AuthorOption } from "@/lib/admin/users";
import { readProfile } from "@/lib/admin/settings";
import { AdminAuthError } from "@/lib/admin/client";
import { adminTitleT } from "@/lib/admin/title";

export async function generateMetadata() {
  return adminTitleT("action.newArticle");
}

// New Article — the editor with no post. Categories are loaded so the picker is
// real; everything else starts blank. The editor asks WordPress for its
// placeholder row the moment it mounts (WordPress's own auto-draft, invisible
// until the first real save — see ArticleEditor's header note) and edits it in
// place under its real URL from then on. The placeholder is requested from the
// CLIENT, never from this render: a page render must not write — prefetches
// and refreshes re-run it, and each would leave another row behind.
export default async function AdminNewArticlePage() {
  let categories: CategoryNode[] = [];
  let templates: PostTemplate[] = [];
  let authors: AuthorOption[] = [];
  let currentAuthor: AuthorOption | null = null;
  try {
    // All at once — see the [id] page for why this must not be sequential.
    // The profile read degrades on its own (.catch): the signed-in user's
    // name is a nicety for the Author row's first label, never worth failing
    // the whole screen over.
    [categories, templates, authors, currentAuthor] = await Promise.all([
      readCategories(),
      listPostTemplates(),
      listAuthors(),
      readProfile()
        .then((p) => ({ id: p.id, name: p.name }))
        .catch(() => null),
    ]);
  } catch (e) {
    if (e instanceof AdminAuthError) redirect("/login");
    // A category-list hiccup shouldn't block creating an article.
  }
  return <ArticleEditor categories={categories} templates={templates} authors={authors} currentAuthor={currentAuthor} />;
}
