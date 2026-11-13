"use client";

import EditorSkeleton from "@/components/admin/articles/EditorSkeleton";
import { useT } from "@/components/admin/i18n";

// Clicking a row in the Articles list waits on TWO WordPress reads (the post
// for edit + the category tree) before the editor can render at all. Without a
// boundary here the nearest one is /admin/loading.tsx, which draws a LIST — so
// the click flashed a table skeleton on the way to an editor. This is the
// editor's own shape, and it shows the instant the click lands.
// A client component only to read the dashboard language from the admin
// layout's provider — a server read of the cookie here would make the
// fallback itself dynamic, and it must stay prefetchable.
export default function ArticleEditorLoading() {
  const t = useT();
  return <EditorSkeleton chrome note={t("articles.loading.article")} />;
}
