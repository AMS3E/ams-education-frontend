import { css, cx } from "@/styled-system/css";
import ScriptedHtml from "@/components/ui/ScriptedHtml";
import SrEmbed from "@/components/article/SrEmbed";
import { splitBody } from "@/lib/article-sliders";

// Typography for the WordPress `post_content` HTML (Gutenberg blocks). Styles
// target the rendered tags/classes so the article reads like the rest of the
// site. Content is first-party (our own CMS), so it's rendered as-is.
const prose = css({
  marginTop: "8px",
  "& p": { fontSize: "18px", lineHeight: 1.95, color: "text", marginTop: "18px" },
  "& h2": { fontSize: "21px", fontWeight: 700, color: "text", marginTop: "28px", marginBottom: "2px" },
  "& h3": { fontSize: "19px", fontWeight: 700, color: "text", marginTop: "24px", marginBottom: "2px" },
  "& figure": { marginTop: "24px", marginBottom: "24px" },
  "& img": { width: "100%", height: "auto", display: "block" },
  "& figcaption": { fontSize: "12.5px", color: "muted", marginTop: "8px", textAlign: "center", fontStyle: "italic" },
  "& a": { color: "brand.blue", textDecoration: "underline" },
  "& ul, & ol": { marginTop: "18px", paddingLeft: "24px" },
  "& li": { fontSize: "18px", lineHeight: 1.95, color: "text" },
  "& blockquote": {
    borderLeftWidth: "3px",
    borderLeftStyle: "solid",
    borderLeftColor: "brand.blue",
    paddingLeft: "16px",
    marginTop: "18px",
    color: "muted",
    fontStyle: "italic",
  },

  // ── Galleries ──────────────────────────────────────────────────────────────
  // ~a third of recent posts carry a `wp-block-gallery` — the most common rich
  // block on the site. Without these rules the flex row never forms and the
  // blanket `img { width: 100% }` above stacks every photo full-bleed.
  // Mirrors core's layout: a wrapping flex row with the live site's 0.5em
  // gutter (WordPress's per-block gallery gap = the theme's block gap,
  // measured 2026-11-11; it was 16px here), two to a row on a phone and three
  // by default from 600px (`columns-default`), overridden by an explicit
  // columns-N. Up to 2026-11-11 only columns 1, 2 and 4 had rules, so a
  // 5-to-8-column gallery fell back to three a row. Each width is WordPress's
  // own sum: (100% - gap x (N - 1)) / N.
  "& .wp-block-gallery": {
    display: "flex",
    flexWrap: "wrap",
    gap: "0.5em",
  },
  "& .wp-block-gallery figure.wp-block-image": {
    // The gallery's own gutter replaces the standalone figure margins.
    margin: 0,
    display: "flex",
    flexDirection: "column",
    flexGrow: 1,
    justifyContent: "center",
    width: "calc(50% - 0.25em)",
    "@media (min-width: 600px)": { width: "calc((100% - 1em) / 3)" },
  },
  "& .wp-block-gallery.columns-1 figure.wp-block-image": { width: "100%" },
  "& .wp-block-gallery.columns-2 figure.wp-block-image": { width: "calc(50% - 0.25em)" },
  "@media (min-width: 600px)": {
    "& .wp-block-gallery.columns-3 figure.wp-block-image": { width: "calc((100% - 1em) / 3)" },
    "& .wp-block-gallery.columns-4 figure.wp-block-image": { width: "calc((100% - 1.5em) / 4)" },
    "& .wp-block-gallery.columns-5 figure.wp-block-image": { width: "calc((100% - 2em) / 5)" },
    "& .wp-block-gallery.columns-6 figure.wp-block-image": { width: "calc((100% - 2.5em) / 6)" },
    "& .wp-block-gallery.columns-7 figure.wp-block-image": { width: "calc((100% - 3em) / 7)" },
    "& .wp-block-gallery.columns-8 figure.wp-block-image": { width: "calc((100% - 3.5em) / 8)" },
  },
  // `is-cropped`: every row's photos share a height, cover-cropped.
  "& .wp-block-gallery.is-cropped figure.wp-block-image img": {
    height: "100%",
    objectFit: "cover",
    flex: 1,
  },

  // ── Text alignment ─────────────────────────────────────────────────────────
  // Gutenberg's "Align text" serializes as these classes; the CSS for them is
  // core's common.css, which the public site doesn't load. Without these rules
  // an aligned paragraph reads left-aligned out here — including ones authored
  // in wp-admin long before our editor offered the control.
  "& .has-text-align-left": { textAlign: "left" },
  "& .has-text-align-center": { textAlign: "center" },
  "& .has-text-align-right": { textAlign: "right" },

  // ── Embeds (TikTok, Facebook, …) ───────────────────────────────────────────
  "& .wp-block-embed": { marginTop: "24px", marginBottom: "24px" },
  "& .wp-block-embed .wp-block-embed__wrapper": {
    display: "flex",
    justifyContent: "center",
  },
  "& .wp-block-embed iframe": { maxWidth: "100%" },
});

/** Renders an article's HTML body from WordPress. ScriptedHtml (rather than a
 *  bare dangerouslySetInnerHTML) is what makes script-driven embeds — TikTok,
 *  the /contact form plugin — actually run, on soft navigations included.
 *
 *  Slider Revolution modules are the one thing lifted OUT of that HTML: their
 *  runtime never travels in `post_content`, so they are framed from WordPress
 *  instead (see splitBody / SrEmbed). Articles without one — every article in a
 *  40-post sample — take the single-part path below, which renders the exact
 *  same element tree this component always did. */
export default function ArticleBody({ html }: { html: string }) {
  const parts = splitBody(html);

  // The overwhelmingly common case, kept byte-identical to the original render
  // rather than merely equivalent: no wrapper div, no keys, no reflow risk.
  if (parts.length === 1 && parts[0].type === "html") {
    return <ScriptedHtml html={parts[0].html} className={cx(prose)} />;
  }

  // `prose` moves to the wrapper so its descendant selectors (& p, & h2, & img)
  // still reach the copy inside each run.
  return (
    <div className={cx(prose)}>
      {parts.map((part, i) =>
        part.type === "html" ? (
          <ScriptedHtml key={i} html={part.html} />
        ) : (
          <SrEmbed key={i} alias={part.alias} ratio={part.ratio} />
        ),
      )}
    </div>
  );
}
