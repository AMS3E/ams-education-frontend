"use client";

import EditorSkeleton from "@/components/admin/articles/EditorSkeleton";
import { useT } from "@/components/admin/i18n";

// Same reasoning as [id]/loading.tsx — New Article reads the category tree
// before it can render, and then loads the same Gutenberg bundle.
// A client component only to read the dashboard language from the admin
// layout's provider — a server read of the cookie here would make the
// fallback itself dynamic, and it must stay prefetchable.
export default function NewArticleLoading() {
  const t = useT();
  return <EditorSkeleton chrome note={t("articles.loading.newArticle")} />;
}
