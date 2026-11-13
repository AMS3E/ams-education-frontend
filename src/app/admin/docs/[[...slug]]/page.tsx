import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { css } from "@/styled-system/css";
import { ac } from "@/components/admin/tokens";
import DocsView from "@/components/admin/docs/DocsView";
import { getSession } from "@/lib/auth/session";
import { adminTitle } from "@/lib/admin/title";
import { findDoc } from "@/lib/admin/docs";
import { loadDoc } from "@/lib/admin/docs-content";

// Docs (owner, 2026-11-12): everything an admin or a future developer needs to
// know about the project. English only. ADMINISTRATORS ONLY, by ROLE: the
// manage_options capability is not enough, because this site gives it to
// Editors, Authors and Contributors too (2026-09 audit), and the Security page
// lists open risks. /admin/docs is the overview; /admin/docs/<slug> each page
// (list in lib/admin/docs.ts). Replaces /admin/stats-guide, which forwards here.

type Props = { params: Promise<{ slug?: string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = findDoc(slug?.[0]);
  return adminTitle(page ? `${page.title} - Docs` : "Docs");
}

export default async function AdminDocsPage({ params }: Props) {
  const session = await getSession();
  if (!session) redirect("/login");

  if (!session.user.roles.includes("administrator")) {
    return (
      <div className={css({ padding: "20px 22px" })}>
        <h1 className={css({ fontSize: "20px", fontWeight: 600 })}>Docs</h1>
        <p className={css({ fontSize: "13px", marginTop: "8px" })} style={{ color: ac.muted }}>
          Your account doesn&rsquo;t have permission to open this page.
        </p>
      </div>
    );
  }

  const { slug } = await params;
  if (slug && slug.length > 1) notFound();
  const page = findDoc(slug?.[0]);
  if (!page) notFound();

  const content = page.soon ? null : await loadDoc(page.slug);
  return <DocsView page={page} content={content} />;
}
