import { notFound, redirect } from "next/navigation";
import ProgramHero from "@/components/admin/programs/ProgramHero";
import ProgramEditProvider from "@/components/admin/programs/ProgramEditContext";
import { readProgramForEdit, type EditableProgram } from "@/lib/admin/program-edit";
import { AdminAuthError } from "@/lib/admin/client";
import { wpProgramLinks } from "@/lib/programs";

// The program page's frame (2026-11-05: one page — header + episodes — not
// Details | Episodes tabs). Loads the real program (movie or tv_show) and hands
// it to ProgramEditProvider, which the header (ProgramHero, with its edit
// drawer) and the episodes below share. The episodes (`children`, page.tsx)
// stream in under the header. While THIS read runs, the route group's
// loading.tsx shows the whole page's skeleton. Page padding comes from
// AdminShell, like every other screen.
export default async function ProgramEditLayout({
  children,
  params,
}: Readonly<{
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}>) {
  const { id } = await params;
  const programId = Number(id);
  if (!Number.isInteger(programId) || programId <= 0) notFound();

  let program: EditableProgram | null;
  try {
    program = await readProgramForEdit(programId);
  } catch (e) {
    if (e instanceof AdminAuthError) redirect("/login");
    throw e;
  }
  if (!program) notFound();

  // Where the top bar's View button points: the program's page on the
  // WORDPRESS site (owner, 2026-11-12). From core REST's cached link list
  // (wpProgramLinks): the fast read's `link` is `/?p=<id>`, which lands on the
  // homepage for a movie. Only published movies: drafts have no page, a
  // tv_show is an episode container. A failed lookup only hides the button.
  let siteUrl = "";
  if (program.type === "movie" && program.status === "publish") {
    try {
      siteUrl = (await wpProgramLinks()).get(program.id) ?? "";
    } catch {
      // WordPress unreachable: no View button, never a broken editor.
    }
    if (!siteUrl && program.link && !/[?&]p=\d/.test(program.link)) siteUrl = program.link;
  }

  return (
    <ProgramEditProvider program={program} siteUrl={siteUrl}>
      <ProgramHero />
      {children}
    </ProgramEditProvider>
  );
}
