import { readFile } from "node:fs/promises";
import path from "node:path";
import { Marked, type Tokens } from "marked";

// Reads a Docs page's Markdown (src/content/docs/<slug>.md) on the server and
// turns it into HTML parts, plus the "On this page" list (every ## and ###).
// A line `<!-- diagram:<name> -->` becomes a diagram part. The raw text is
// kept for the Copy page button.
//
// The folder is listed in next.config.ts `outputFileTracingIncludes`, so the
// standalone build (Dokploy's Docker image) carries the files. The content is
// ours and trusted: it is rendered as HTML without sanitising.

export type DocPart = { type: "html"; html: string } | { type: "diagram"; name: string };
export interface TocItem {
  id: string;
  text: string;
  level: 2 | 3;
}
export interface DocContent {
  /** The Markdown without its leading "# Title" line. */
  raw: string;
  parts: DocPart[];
  toc: TocItem[];
}

const DIR = path.join(process.cwd(), "src/content/docs");
const DIAGRAM = /^<!--\s*diagram:([a-z0-9-]+)\s*-->\s*$/;

/** "Dashboard: the top strip" -> "dashboard-the-top-strip". */
function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/<[^>]+>/g, "")
      .replace(/&[a-z]+;/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "section"
  );
}

/** Strips Markdown emphasis and code marks from a heading for the list. */
function plain(text: string): string {
  return text.replace(/[*_`]/g, "").trim();
}

function makeMarked(ids: Map<string, string>) {
  const md = new Marked({ gfm: true, async: false });
  md.use({
    renderer: {
      // Headings get the id the "On this page" list links to, and a small #
      // link that shows on hover (copy it to point someone at a section).
      heading({ tokens, depth, text }) {
        const inner = this.parser.parseInline(tokens);
        const id = ids.get(text);
        if (!id) return `<h${depth}>${inner}</h${depth}>`;
        return `<h${depth} id="${id}">${inner}<a class="doc-anchor" href="#${id}" aria-label="Link to this section">#</a></h${depth}>`;
      },
      // External links open in a new tab; links inside the docs stay in place.
      link({ href, title, tokens }) {
        const text = this.parser.parseInline(tokens);
        const t = title ? ` title="${title}"` : "";
        return /^https?:\/\//.test(href)
          ? `<a href="${href}"${t} target="_blank" rel="noreferrer">${text}</a>`
          : `<a href="${href}"${t}>${text}</a>`;
      },
    },
  });
  return md;
}

export async function loadDoc(slug: string): Promise<DocContent | null> {
  // The slug comes from the address bar: only plain names reach the disk.
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  let file: string;
  try {
    file = await readFile(path.join(DIR, `${slug}.md`), "utf8");
  } catch {
    return null;
  }
  // The page title comes from the contents list, so a leading "# Title" (handy
  // when reading the file as plain text) is dropped.
  const lines = file.replace(/\r\n/g, "\n").split("\n");
  if (lines[0]?.startsWith("# ")) lines.shift();
  const raw = lines.join("\n").trim();

  // One pass over the headings first: ids (unique) and the page's list.
  const ids = new Map<string, string>();
  const used = new Set<string>();
  const toc: TocItem[] = [];
  for (const tok of new Marked({ gfm: true }).lexer(raw)) {
    if (tok.type !== "heading") continue;
    const h = tok as Tokens.Heading;
    if (h.depth !== 2 && h.depth !== 3) continue;
    let id = slugify(h.text);
    for (let n = 2; used.has(id); n++) id = `${slugify(h.text)}-${n}`;
    used.add(id);
    ids.set(h.text, id);
    toc.push({ id, text: plain(h.text), level: h.depth });
  }

  const md = makeMarked(ids);
  const parts: DocPart[] = [];
  let buf: string[] = [];
  const flush = () => {
    const text = buf.join("\n").trim();
    if (text) parts.push({ type: "html", html: md.parse(text) as string });
    buf = [];
  };
  for (const line of raw.split("\n")) {
    const m = DIAGRAM.exec(line);
    if (m) {
      flush();
      parts.push({ type: "diagram", name: m[1] });
    } else buf.push(line);
  }
  flush();
  return { raw, parts, toc };
}
