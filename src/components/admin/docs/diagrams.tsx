import { css } from "@/styled-system/css";

/* -------------------------------------------------------------------------- *
 * Diagrams for the Docs pages, placed by a `<!-- diagram:<name> -->` line in
 * the Markdown. Plain SVG coloured through the admin tokens (CSS variables),
 * so they follow light / dark. Wider than a phone: they scroll sideways inside
 * their card.
 * -------------------------------------------------------------------------- */

export function Diagram({ name }: { name: string }) {
  if (name === "architecture") return <Architecture />;
  return null;
}

const V = {
  text: "var(--colors-admin-text)",
  sub: "var(--colors-admin-sub)",
  muted: "var(--colors-admin-muted)",
  box: "var(--colors-admin-surface)",
  group: "var(--colors-admin-surface-sunken)",
  line: "var(--colors-admin-border-strong)",
  accent: "var(--colors-admin-accent-text)",
  tint: "var(--colors-admin-accent-tint)",
};

/** A box: a bold title and up to two quiet lines under it. Rows are fixed
 *  (title at +25, lines at +46 / +62), so boxes side by side line up. Keep
 *  each line under about 40 characters for a 288-wide box. */
function Box({ x, y, w, h, title, lines = [], strong = false }: { x: number; y: number; w: number; h: number; title: string; lines?: string[]; strong?: boolean }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={strong ? V.tint : V.box} stroke={V.line} strokeWidth={1} />
      <text x={x + 16} y={y + 25} fontSize={14} fontWeight={600} fill={V.text}>
        {title}
      </text>
      {lines.map((l, i) => (
        <text key={i} x={x + 16} y={y + 46 + i * 16} fontSize={12} fill={V.sub}>
          {l}
        </text>
      ))}
    </g>
  );
}

function Group({ x, y, w, h, title, lines }: { x: number; y: number; w: number; h: number; title: string; lines: string[] }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={14} fill={V.group} stroke={V.line} strokeWidth={1} strokeDasharray="4 4" />
      <text x={x + 16} y={y + 30} fontSize={15} fontWeight={700} fill={V.text}>
        {title}
      </text>
      {lines.map((l, i) => (
        <text key={i} x={x + 16} y={y + 50 + i * 16} fontSize={12} fill={V.muted}>
          {l}
        </text>
      ))}
    </g>
  );
}

/** An arrow along a path of straight segments ("M x y H x V y ..."), with an
 *  optional label. The label is outlined in the card colour so a line under
 *  it never cuts through the letters. */
function Arrow({ d, label, lx, ly }: { d: string; label?: string; lx?: number; ly?: number }) {
  return (
    <g>
      <path d={d} fill="none" stroke={V.accent} strokeWidth={1.6} strokeLinejoin="round" markerEnd="url(#docs-arrow)" />
      {label && lx !== undefined && ly !== undefined ? (
        <text x={lx} y={ly} fontSize={11.5} textAnchor="middle" fill={V.accent} fontWeight={600} stroke={V.box} strokeWidth={4} paintOrder="stroke">
          {label}
        </text>
      ) : null}
    </g>
  );
}

/* Grid (viewBox 1040 x 620):
 *   people     x 20-220
 *   Next.js    x 290-620   (dashboard box 306-604)
 *   WordPress  x 700-1020  (boxes 716-1004)
 *   rows: Readers = Public website (centre y 111); AMS Staff = dashboard =
 *   Fast Read API (centre y 292); the save arrow leaves the dashboard's top
 *   and turns right into the Frontend API (centre y 200). */
function Architecture() {
  return (
    <figure className={css({ margin: 0, display: "grid", gap: "8px", minWidth: 0 })}>
      <div className={css({ overflowX: "auto", borderRadius: "10px" })}>
        <svg
          viewBox="0 0 1040 620"
          role="img"
          aria-label="Readers open the WordPress website. AMS staff use the Next.js admin dashboard, which writes through the AMS Frontend API and reads through the AMS Fast Read API, both plugins inside WordPress. Media files, ads and Cloudflare sit around them."
          className={css({ display: "block", width: "100%", minWidth: "780px", height: "auto", fontFamily: "inherit" })}
        >
          <defs>
            <marker id="docs-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0L10 5L0 10z" fill={V.accent} />
            </marker>
          </defs>

          {/* People */}
          <Box x={20} y={80} w={200} h={62} title="Readers" lines={["the public"]} />
          <Box x={20} y={256} w={200} h={72} title="AMS Staff" lines={["Primarily for Articles and", "Programs operations"]} />

          {/* The Next.js app */}
          <Group x={290} y={170} w={330} h={190} title="Next.js app" lines={["Dokploy for production", "Vercel for staging"]} />
          <Box x={306} y={250} w={298} h={84} title="Admin dashboard" lines={["edit.edu.ams.com.kh/admin"]} strong />

          {/* WordPress server */}
          <Group x={700} y={20} w={320} h={492} title="WordPress server" lines={["aaPanel · all three AMS3E sites · MPTC"]} />
          <Box x={716} y={80} w={288} h={62} title="Public website" lines={["education.ams.com.kh (Vodi theme)"]} />
          <Box x={716} y={164} w={288} h={72} title="AMS Frontend API" lines={["Our main plugin: the addresses the", "dashboard uses to work in WordPress"]} strong />
          <Box x={716} y={256} w={288} h={72} title="AMS Fast Read API" lines={["Our shortcut plugin: reads the", "database directly, in a split second"]} strong />
          <Box x={716} y={348} w={288} h={62} title="Other plugins" lines={["Yoast, MasVideos, Popular Posts…"]} />
          <Box x={716} y={430} w={288} h={62} title="Database" lines={["posts, users, categories, views, etc."]} />

          {/* Around them */}
          <text x={20} y={548} fontSize={12} fontWeight={600} fill={V.muted}>
            Around them
          </text>
          <Box x={20} y={558} w={317} h={56} title="Media files" lines={["s3.ams.com.kh"]} />
          <Box x={361} y={558} w={318} h={56} title="Ads" lines={["ads.ams.com.kh (Revive) + Damrei"]} />
          <Box x={703} y={558} w={317} h={56} title="Cloudflare" lines={["the ams.com.kh addresses (DNS) · MPTC"]} />

          {/* Arrows: straight lines and right angles only. */}
          <Arrow d="M220 111 H712" label="reads the news" lx={466} ly={103} />
          <Arrow d="M220 292 H302" />
          <Arrow d="M560 250 V200 H712" label="write" lx={660} ly={192} />
          <Arrow d="M604 292 H712" label="read" lx={660} ly={284} />
        </svg>
      </div>
      <figcaption className={css({ fontSize: "12.5px", color: "var(--colors-admin-muted)" })}>
        Teal boxes are ours (AMS). Readers go straight to WordPress; the dashboard reads through the fast plugin and writes (saves, publishes, deletes, signs in) through the main one.
      </figcaption>
    </figure>
  );
}
