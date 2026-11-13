// Centralized admin palette.
//
// WHAT CHANGED, AND WHY IT MATTERS AT EVERY CALL SITE: these used to be literal
// hex strings. They are now CSS custom properties emitted by Panda's semantic
// tokens (see the `admin` block in panda.config.ts), which flip on
// `[data-theme="dark"]`.
//
// That indirection is the whole dark-mode mechanism. The admin applies most of
// its colour through inline `style={{ … }}` — deliberately, because Panda
// extracts `css()` statically and cannot see runtime-computed values — and an
// inline literal hex can never respond to a theme. A `var()` can. So every
// existing `style={{ background: ac.surface }}` keeps working untouched and
// simply resolves per theme.
//
// The theme itself is the SITE's existing mechanism, not a second one: the root
// layout's pre-paint script and `ThemeToggle` already own `data-theme` on
// <html> for the public site, and the admin now rides the same attribute.
//
// Values are measured, not chosen by eye — see the panda.config.ts header for
// what was validated (all-pairs CVD on the categorical hues, WCAG AA on every
// text and status role, in BOTH themes).
/** A font size for an inline `style` (or an SVG), following the person's text
 *  text size like every css() fontSize does (panda.config.ts `utilities.fontSize`,
 *  owner's pick 2026-11-12). css() px sizes need nothing; this is only for
 *  sizes Panda never sees. */
export const textPx = (n: number) => `calc(${n}px * var(--admin-text, 1))`;

export const ac = {
  /* ---- surfaces ---- */
  canvas: "var(--colors-admin-canvas)",
  surface: "var(--colors-admin-surface)",
  surfaceHover: "var(--colors-admin-surface-hover)",
  /** See-through gray fill (FB `fill`): pill tracks, gray buttons, row hover,
   *  the sidebar's resting icon tile. Reads right on the ground AND a card. */
  fill: "var(--colors-admin-fill)",
  fillHover: "var(--colors-admin-fill-hover)",
  /** The selected pill inside a switch track. */
  thumb: "var(--colors-admin-thumb)",
  /** Bar tracks (the thin rule under a ranked title). */
  surface3: "var(--colors-admin-surface3)",
  /** Recessed: table header bands, segmented-control tracks, input fills. */
  surfaceSunken: "var(--colors-admin-surface-sunken)",
  rowLine: "var(--colors-admin-row-line)",
  border: "var(--colors-admin-border)",
  borderStrong: "var(--colors-admin-border-strong)",

  /* ---- ink ---- */
  text: "var(--colors-admin-text)", // primary
  sub: "var(--colors-admin-sub)", // secondary
  muted: "var(--colors-admin-muted)", // tertiary / meta — AA on every surface
  /** Placeholders, chart axis labels, decorative rules. Clears 3:1, not 4.5 —
   *  never use it for text a reader must be able to read comfortably. */
  faint: "var(--colors-admin-faint)",

  /* ---- accent: BLUE — the AMS Facebook Tool's primary (2026-11-05) ----
   *  One blue for actions, selection and links. Values and the two contrast
   *  trade-offs: the admin block in panda.config.ts. */
  accent: "var(--colors-admin-accent)",
  accentHover: "var(--colors-admin-accent-hover)",
  /** Text/icon colour ON an accent fill. White in both themes today (the FB
   *  tool's primaryInk) — still read it from here rather than hardcoding
   *  white, so a future fill change is one edit. */
  accentFg: "var(--colors-admin-accent-fg)",
  /** A DEEPER blue than `accent` in light — as text, the fill value misses AA
   *  on white. For clickable text. */
  accentText: "var(--colors-admin-accent-text)",
  accentTint: "var(--colors-admin-accent-tint)",

  /* ---- status: colour informs, never decorates, never the only channel ---- */
  good: "var(--colors-admin-good)",
  goodTint: "var(--colors-admin-good-tint)",
  warn: "var(--colors-admin-warn)",
  warnTint: "var(--colors-admin-warn-tint)",
  danger: "var(--colors-admin-danger)",
  dangerTint: "var(--colors-admin-danger-tint)",
  /** Destructive BUTTON fill — needs white on it at 4.5:1, which the `danger`
   *  text step above is far too light for in dark mode. */
  dangerFill: "var(--colors-admin-danger-fill)",
  neutralTint: "var(--colors-admin-neutral-tint)",

  /* ---- data ---- */
  /** Categorical slot 1, and the only colour a single-series chart uses. */
  data: "var(--colors-admin-data)",
  dataSoft: "var(--colors-admin-data-soft)",
  /** Stories-published bars under the pageviews line: quiet gray. */
  bar: "var(--colors-admin-bar)",
  barHover: "var(--colors-admin-bar-hover)",
  barSoft: "var(--colors-admin-bar-soft)",
  cat2: "var(--colors-admin-cat2)",
  cat3: "var(--colors-admin-cat3)",
  cat4: "var(--colors-admin-cat4)",

  /* ---- chrome ---- */
  focus: "var(--colors-admin-focus)",
  /** Dark in both themes: chart endpoint labels, toasts. */
  toast: "var(--colors-admin-toast)",
  toastInk: "var(--colors-admin-toast-ink)",
  overlay: "var(--colors-admin-overlay)",

  /** Diagonal-stripe fill for image placeholders where there is no real media. */
  skeleton:
    "repeating-linear-gradient(45deg,var(--colors-admin-skeleton-base),var(--colors-admin-skeleton-base) 5px,var(--colors-admin-skeleton-sheen) 5px,var(--colors-admin-skeleton-sheen) 10px)",
  skeletonBase: "var(--colors-admin-skeleton-base)",
  skeletonSheen: "var(--colors-admin-skeleton-sheen)",

  /** Elevation. Dark mode gets its own, deeper values — a 5%-black shadow is
   *  invisible on a near-black canvas. */
  /** FB `card` — every white card. */
  shadowSm: "var(--shadows-admin-sm)",
  /** FB `pop` — menus, popovers, dialogs. */
  shadowMd: "var(--shadows-admin-md)",
  shadowCardHover: "var(--shadows-admin-card-hover)",
  /** The selected pill in a switch. */
  shadowThumb: "var(--shadows-admin-thumb)",
  /** A white field on a white card: faint ring + shadow. */
  shadowField: "var(--shadows-admin-field)",
  /** The gradient tile's glow, a box-shadow (a `filter` until 2026-11-10,
   *  which made the rounded corners look jagged). `none` in dark. */
  tileGlow: "var(--shadows-admin-tile)",
} as const;

/* -------------------------------------------------------------------------- *
 * Brand and motion — the same in both themes, so plain values.
 * -------------------------------------------------------------------------- */

/** The AMS Education light → deep blue gradient: the current page's sidebar tile
 *  and the page header's tile. Same in light and dark. Both stops are taken
 *  from the education favicon (src/app/icon.png): its light blue top-left
 *  #1BA5ED and its deep blue bottom-right #1A36AE. */
export const BRAND_GRADIENT = "linear-gradient(135deg, #1ba5ed 0%, #1a36ae 100%)";

/** Motion, from the AMS Facebook Tool's panda tokens.
 *
 *  ⚠ RUNTIME ONLY — for inline `style={{ }}` and JS (the island's glide). Inside
 *  `css({ })` write the Panda tokens instead: "token(durations.adminFast)",
 *  "token(easings.adminOut)" (panda.config.ts). Panda reads css() at build time
 *  and silently DROPS a value pieced together from these constants
 *  (`${motion.out}`) — measured 2026-11-05: none of them reached the CSS.  Everything is short and
 *  eases OUT (fast start, soft landing); nothing runs past 300ms. Reduced
 *  motion: press-scale and pop-in sit behind `_motionSafe` at the call sites;
 *  colour fades stay, they are not motion. */
export const motion = {
  /** The built-in CSS easings are too weak to feel intentional. */
  out: "cubic-bezier(0.23, 1, 0.32, 1)",
  press: "140ms",
  fast: "150ms",
  base: "200ms",
  /** The island's drawer curve (iOS-like sheet, from Ionic): most of the travel
   *  happens up front. Opening / pinning / narrowing run `panel` on it;
   *  closing runs the faster `panelExit` on `out`. */
  drawer: "cubic-bezier(0.32, 0.72, 0, 1)",
  panel: "380ms",
  panelExit: "260ms",
} as const;

/** The standard colour/background fade, for an inline `transition` value
 *  (runtime only — see the warning on `motion`). */
export const fade = `background-color ${motion.fast} ease, color ${motion.fast} ease, border-color ${motion.fast} ease, box-shadow ${motion.fast} ease, opacity ${motion.fast} ease`;

/** The PUBLIC site's page background — deliberately NOT an `admin.*` token.
 *
 *  The article editor's document sheet paints itself with this so a writer's
 *  words sit on the exact surface they publish onto. `ArticleBody` sets no
 *  background of its own, so a published article inherits `page.bg`: #ffffff
 *  in light, #0e0e12 in dark.
 *
 *  Why not `ac.surface`: the admin's surface and the public article sheet only
 *  match in light mode (#18181b vs #0e0e12 in dark). Borrowing the admin token
 *  would preview every article on a ground no reader ever sees, and the whole
 *  point of the sheet is fidelity. Borrow the real token. */
export const publishedPageBg = "var(--colors-page-bg)";

/** The four categorical slots, in fixed order. Assign by ENTITY and never
 *  cycle: a fifth series folds into "Other" or the chart facets into small
 *  multiples. Four is the validated ceiling — six failed all-pairs colour-vision
 *  separation, so a fifth hue would be a guess dressed as a decision. */
export const CATEGORICAL = [ac.data, ac.cat2, ac.cat3, ac.cat4] as const;

/** WordPress's post statuses, `future` included as "Scheduled" — WordPress's
 *  own WP-Cron publishes scheduled posts on this server (re-enabled on all
 *  three sites 2026-09-15/16, S56); this app only sets the date. */
export type Status = "Published" | "Scheduled" | "Pending" | "Draft" | "Private";

export function statusColors(s: Status): { fg: string; bg: string } {
  switch (s) {
    case "Published":
      return { fg: ac.good, bg: ac.goodTint };
    case "Pending":
      return { fg: ac.warn, bg: ac.warnTint };
    case "Scheduled":
      // The accent's informational tone: queued and on its way, neither a
      // warning nor "done". A missed schedule is the list's own warn badge.
      return { fg: ac.accentText, bg: ac.accentTint };
    case "Private":
      // Not a warning colour: private is a deliberate editorial state, not a
      // problem. Neutral reads as "restricted" without shouting.
      return { fg: ac.sub, bg: ac.fill };
    default:
      return { fg: ac.sub, bg: ac.fill };
  }
}
