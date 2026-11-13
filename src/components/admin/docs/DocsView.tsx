import Link from "next/link";
import { css } from "@/styled-system/css";
import { Icon } from "../icons";
import { DOC_GROUPS, docGroupOf, docHref, docNeighbours, type DocPage } from "@/lib/admin/docs";
import type { DocContent } from "@/lib/admin/docs-content";
import { Diagram } from "./diagrams";
import { DocsToc, CopyPageButton } from "./DocsClient";

/* -------------------------------------------------------------------------- *
 * The Docs screen (owner, 2026-11-12, after the Next.js docs and ABA PayWay's
 * developer docs): one white sheet with three columns.
 *   - left: the contents list, plain text, the current page tinted;
 *   - middle: breadcrumb, big title, Copy page, a lead line, then the page as
 *     one flowing text (no cards), Previous / Next at the foot;
 *   - right: "On this page" (every ## and ###), following the scroll.
 * Narrower: the right column goes first (under 1500px of window), then the
 * contents list turns into a row of pills above the page (under 1000px).
 * Server component except DocsToc and CopyPageButton.
 * -------------------------------------------------------------------------- */

export default function DocsView({ page, content }: { page: DocPage; content: DocContent | null }) {
  const group = docGroupOf(page.slug);
  const { prev, next } = docNeighbours(page.slug);
  const toc = content?.toc ?? [];

  return (
    <div
      className={css({
        background: "var(--colors-admin-surface)",
        borderRadius: "16px",
        boxShadow: "var(--shadows-admin-sm)",
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)",
        "@media (min-width: 1000px)": { gridTemplateColumns: "250px minmax(0, 1fr)" },
        "@media (min-width: 1500px)": { gridTemplateColumns: "250px minmax(0, 1fr) 230px" },
      })}
    >
      <Contents current={page.slug} />

      <article
        className={css({
          minWidth: 0,
          padding: "28px 20px 40px",
          "@media (min-width: 640px)": { padding: "36px 44px 48px" },
          "@media (min-width: 1000px)": { padding: "40px 52px 56px" },
        })}
      >
        <div className={css({ maxWidth: "780px", marginInline: "auto", display: "grid", gap: "0" })}>
          {/* Breadcrumb */}
          <nav aria-label="Breadcrumb" className={css({ display: "flex", alignItems: "center", gap: "6px", fontSize: "13.5px", color: "var(--colors-admin-muted)" })}>
            <Link href="/admin/docs" className={crumbLink}>
              Docs
            </Link>
            <Icon name="chevronRight" size={13} strokeWidth={2} />
            <span className={css({ color: "var(--colors-admin-text)", fontWeight: 500 })}>{group}</span>
          </nav>

          <header className={css({ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "16px", flexWrap: "wrap", marginTop: "14px" })}>
            <h1 className={css({ margin: 0, fontSize: "34px", fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.15, textWrap: "balance" })}>{page.title}</h1>
            {content ? <CopyPageButton title={page.title} raw={content.raw} /> : null}
          </header>
          <p className={css({ margin: "12px 0 0", fontSize: "17px", lineHeight: 1.6, color: "var(--colors-admin-sub)", maxWidth: "62ch" })}>{page.sub}</p>

          <div className={css({ height: "1px", background: "var(--colors-admin-row-line)", margin: "28px 0 8px" })} />

          {page.soon || !content ? (
            <div className={css({ marginTop: "20px" })}>
              <div className={prose}>
                <blockquote>
                  <p>
                    <strong>Not written yet.</strong> This page is planned and will appear here when it is ready.
                  </p>
                </blockquote>
              </div>
            </div>
          ) : (
            <div className={css({ display: "grid", gap: "18px", marginTop: "12px" })}>
              {content.parts.map((p, i) =>
                p.type === "diagram" ? <Diagram key={i} name={p.name} /> : <div key={i} className={prose} dangerouslySetInnerHTML={{ __html: p.html }} />,
              )}
            </div>
          )}

          {prev || next ? (
            <div
              className={css({
                display: "grid",
                gap: "12px",
                marginTop: "48px",
                gridTemplateColumns: "minmax(0, 1fr)",
                "@media (min-width: 640px)": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
              })}
            >
              {prev ? <PagerLink page={prev} label="Previous" /> : <span />}
              {next ? <PagerLink page={next} label="Next" alignEnd /> : null}
            </div>
          ) : null}
        </div>
      </article>

      {toc.length ? (
        <aside className={css({ display: "none", "@media (min-width: 1500px)": { display: "block" }, padding: "40px 24px 40px 0" })}>
          <DocsToc items={toc} />
        </aside>
      ) : (
        <span className={css({ display: "none", "@media (min-width: 1500px)": { display: "block" } })} />
      )}
    </div>
  );
}

function Contents({ current }: { current: string }) {
  return (
    <nav
      aria-label="Docs contents"
      className={css({
        minWidth: 0,
        padding: "16px 16px 0",
        "@media (min-width: 1000px)": { padding: "36px 16px", borderRight: "1px solid var(--colors-admin-row-line)" },
      })}
    >
      <div
        className={css({
          display: "flex",
          gap: "6px",
          overflowX: "auto",
          "@media (min-width: 1000px)": { position: "sticky", top: "24px", display: "grid", gap: "20px", overflow: "visible" },
        })}
      >
        {DOC_GROUPS.map((g) => (
          <div key={g.title} className={css({ display: "contents", "@media (min-width: 1000px)": { display: "grid", gap: "1px" } })}>
            <div
              className={css({
                display: "none",
                "@media (min-width: 1000px)": { display: "block", fontSize: "13px", fontWeight: 650, lineHeight: 1.4, padding: "0 10px 4px", color: "var(--colors-admin-text)" },
              })}
            >
              {g.title}
            </div>
            {g.pages.map((p) => (
              <Link key={p.slug} href={docHref(p.slug)} aria-current={p.slug === current ? "page" : undefined} className={navItem}>
                <span className={css({ overflow: "hidden", textOverflow: "ellipsis" })}>{p.title}</span>
                {p.soon ? <span className={soonBadge}>soon</span> : null}
              </Link>
            ))}
          </div>
        ))}
      </div>
    </nav>
  );
}

function PagerLink({ page, label, alignEnd = false }: { page: DocPage; label: string; alignEnd?: boolean }) {
  return (
    <Link
      href={docHref(page.slug)}
      className={css({
        display: "grid",
        gap: "2px",
        padding: "14px 18px",
        borderRadius: "12px",
        border: "1px solid var(--colors-admin-border)",
        textDecoration: "none",
        color: "inherit",
        textAlign: alignEnd ? "right" : "left",
        transition: "border-color token(durations.adminFast) ease, background-color token(durations.adminFast) ease",
        _pointerHover: { borderColor: "var(--colors-admin-border-strong)", background: "var(--colors-admin-fill)" },
        _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
      })}
    >
      <span className={css({ fontSize: "12.5px", color: "var(--colors-admin-muted)" })}>{label}</span>
      <span className={css({ fontSize: "15px", fontWeight: 600, color: "var(--colors-admin-text)" })}>{page.title}</span>
    </Link>
  );
}

const crumbLink = css({
  color: "inherit",
  textDecoration: "none",
  _pointerHover: { color: "var(--colors-admin-text)" },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px", borderRadius: "4px" },
});

/** Neutral, like most docs sites (owner, 2026-11-12: no teal here): grey
 *  text, darker on hover with a faint grey fill; the current page in full
 *  text colour on the same grey, semibold. Every row is the same height. */
const navItem = css({
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: "8px",
  flex: "none",
  whiteSpace: "nowrap",
  minHeight: "calc(34px * var(--admin-text, 1))",
  padding: "0 12px",
  borderRadius: "999px",
  fontSize: "14.5px",
  lineHeight: 1.3,
  textDecoration: "none",
  color: "var(--colors-admin-sub)",
  background: "var(--colors-admin-fill)",
  transition: "background-color token(durations.adminFast) ease, color token(durations.adminFast) ease",
  _pointerHover: { color: "var(--colors-admin-text)", background: "var(--colors-admin-fill-hover)" },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-2px" },
  "@media (min-width: 1000px)": {
    borderRadius: "8px",
    padding: "0 10px",
    background: "transparent",
    _pointerHover: { background: "var(--colors-admin-fill)" },
  },
  "&[aria-current=page]": { color: "var(--colors-admin-text)", fontWeight: 600, background: "var(--colors-admin-fill)" },
});

/** "soon": quiet grey text, no box, so unwritten pages don't shout. */
const soonBadge = css({
  fontSize: "12px",
  fontWeight: 500,
  color: "var(--colors-admin-faint)",
});

/** The page text. Sizes are px, so they follow the admin text size. */
const prose = css({
  fontSize: "15px",
  lineHeight: 1.75,
  color: "var(--colors-admin-text)",
  minWidth: 0,
  "& > * + *": { marginTop: "14px" },
  "& > :first-child": { marginTop: 0 },
  "& p, & ul, & ol, & blockquote, & pre, & table": { marginBottom: 0 },
  "& h2": {
    fontSize: "24px",
    fontWeight: 700,
    letterSpacing: "-0.02em",
    lineHeight: 1.3,
    marginTop: "44px",
    marginBottom: 0,
    scrollMarginTop: "24px",
  },
  "& h3": { fontSize: "18px", fontWeight: 650, lineHeight: 1.35, marginTop: "30px", marginBottom: 0, scrollMarginTop: "24px" },
  "& h2 + *, & h3 + *": { marginTop: "12px" },
  "& .doc-anchor": {
    marginLeft: "8px",
    color: "var(--colors-admin-faint)",
    textDecoration: "none",
    fontWeight: 500,
    opacity: 0,
    transition: "opacity token(durations.adminFast) ease",
  },
  "& h2:hover .doc-anchor, & h3:hover .doc-anchor, & .doc-anchor:focus-visible": { opacity: 1 },
  "& ul, & ol": { paddingLeft: "22px", display: "grid", gap: "8px" },
  "& ul": { listStyle: "disc" },
  "& ol": { listStyle: "decimal" },
  "& li::marker": { color: "var(--colors-admin-muted)" },
  "& li > p": { margin: 0 },
  "& a:not(.doc-anchor)": { color: "var(--colors-admin-accent-text)", fontWeight: 500, textDecoration: "underline", textUnderlineOffset: "3px", textDecorationThickness: "1px" },
  "& strong": { fontWeight: 650 },
  "& code": {
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    fontSize: "13px",
    padding: "2px 6px",
    borderRadius: "6px",
    border: "1px solid var(--colors-admin-border)",
    background: "var(--colors-admin-surface-sunken)",
    overflowWrap: "anywhere",
  },
  "& pre": {
    maxWidth: "100%",
    overflowX: "auto",
    padding: "16px 18px",
    borderRadius: "12px",
    border: "1px solid var(--colors-admin-border)",
    background: "var(--colors-admin-surface-sunken)",
    lineHeight: 1.6,
  },
  "& pre code": { padding: 0, border: 0, background: "transparent", fontSize: "13px" },
  // A "> " quote is a note: a tinted box.
  "& blockquote": {
    margin: 0,
    padding: "14px 18px",
    borderRadius: "12px",
    background: "var(--colors-admin-accent-tint)",
    fontSize: "14.5px",
    lineHeight: 1.65,
  },
  "& blockquote > p + p": { marginTop: "8px" },
  "& blockquote > p": { margin: 0 },
  // Tables sit in a bordered box and scroll inside it on a phone.
  "& table": {
    display: "block",
    width: "max-content",
    maxWidth: "100%",
    overflowX: "auto",
    borderCollapse: "separate",
    borderSpacing: 0,
    border: "1px solid var(--colors-admin-border)",
    borderRadius: "12px",
    fontSize: "14px",
  },
  "& th": {
    textAlign: "left",
    fontSize: "13px",
    fontWeight: 650,
    padding: "10px 14px",
    whiteSpace: "nowrap",
    color: "var(--colors-admin-text)",
    background: "var(--colors-admin-surface-sunken)",
    borderBottom: "1px solid var(--colors-admin-border)",
  },
  "& td": { padding: "11px 14px", verticalAlign: "top", lineHeight: 1.6, borderTop: "1px solid var(--colors-admin-row-line)", minWidth: "130px" },
  "& tr:first-child td": { borderTop: 0 },
  "& td:first-child": { fontWeight: 600 },
  "& hr": { border: 0, height: "1px", background: "var(--colors-admin-row-line)", margin: "32px 0" },
});
