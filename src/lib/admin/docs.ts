// The admin Docs (/admin/docs, owner 2026-11-12): everything an admin or a
// future developer needs to know about this project, in plain words.
// Administrator ROLE only (see the route), English only.
//
// Each page is a Markdown file in src/content/docs/<slug>.md, so it can be
// edited as plain text: "## " and "### " headings fill the "On this page"
// list, "> " is a tinted note, and a line `<!-- diagram:<name> -->` is swapped
// for a drawn diagram (components/admin/docs/diagrams.tsx). To add a page:
// write the file, then list it below.
//
// NO passwords, tokens or keys on any page (owner's rule): say where a secret
// lives (aaPanel, Dokploy, wp-config), never what it is. These pages ship
// inside the app.

export interface DocPage {
  slug: string;
  title: string;
  /** One line under the title. */
  sub: string;
  /** Not written yet: listed in the contents, greyed, with a short note. */
  soon?: boolean;
}

export interface DocGroup {
  title: string;
  pages: DocPage[];
}

export const DOC_GROUPS: DocGroup[] = [
  {
    title: "Start here",
    pages: [
      { slug: "overview", title: "How it fits together", sub: "The pieces, where each one runs, and what happens when you publish." },
      { slug: "new-developer", title: "For a new developer", sub: "The repos, running it locally, checking a change, the house rules." },
    ],
  },
  {
    title: "Reference",
    pages: [
      { slug: "plugins", title: "Plugins", sub: "Every AMS plugin: what it does, its version, what breaks without it." },
      { slug: "endpoints", title: "Endpoints", sub: "Every WordPress address the dashboard calls, and the traps." },
      { slug: "stats", title: "How the numbers work", sub: "Where every views and stats number in the dashboard comes from." },
    ],
  },
  {
    title: "Running it",
    pages: [
      { slug: "how-to", title: "How-to", sub: "Deploying, uploading a plugin, clearing caches, fixing blank ads." },
      { slug: "security", title: "Security", sub: "How sign-in and permissions work, where secrets live, open risks." },
      { slug: "known-issues", title: "Known issues", sub: "What is broken or parked, and why." },
    ],
  },
  {
    title: "History",
    pages: [{ slug: "updates", title: "Update log", sub: "What changed and when, in plain words.", soon: true }],
  },
];

export const DOC_PAGES: DocPage[] = DOC_GROUPS.flatMap((g) => g.pages);

export const DEFAULT_DOC = "overview";

export function findDoc(slug: string | undefined): DocPage | undefined {
  return DOC_PAGES.find((p) => p.slug === (slug ?? DEFAULT_DOC));
}

export function docHref(slug: string): string {
  return slug === DEFAULT_DOC ? "/admin/docs" : `/admin/docs/${slug}`;
}

export function docGroupOf(slug: string): string | undefined {
  return DOC_GROUPS.find((g) => g.pages.some((p) => p.slug === slug))?.title;
}

/** The pages before and after this one in the contents order (written pages
 *  only), for the Previous / Next links at the foot of a page. */
export function docNeighbours(slug: string): { prev?: DocPage; next?: DocPage } {
  const ready = DOC_PAGES.filter((p) => !p.soon || p.slug === slug);
  const i = ready.findIndex((p) => p.slug === slug);
  return { prev: i > 0 ? ready[i - 1] : undefined, next: i >= 0 && i < ready.length - 1 ? ready[i + 1] : undefined };
}
