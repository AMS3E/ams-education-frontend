import { css } from "@/styled-system/css";

/*
 * Styles for the island menu (Island.tsx) — the AMS Facebook Tool's island,
 * on this admin's tokens (`--colors-admin-*`, `--shadows-admin-*`).
 *
 * THE 36px COLUMN: every icon's centre sits 36px from the island's left edge,
 * in the open panel and in both sidebars (12px panel padding + 8px row padding
 * + half a 32px tile). Narrowing to slim (72px = twice 36) then only clips the
 * labels; the icons stay exactly where they are.
 */

/** The height of a menu row and the gap under it. */
export const ROW_H = 44;
export const ROW_GAP = 4;

/*
 * A full-width strip pinned to the top or bottom edge, laying the island out at
 * its left, centre or right. The strip lets clicks through; only the island
 * catches them. Dragging moves the strip. Static classes per row and column
 * (Panda only extracts static styles).
 */
const stripBase = {
  position: "fixed",
  left: 0,
  right: 0,
  zIndex: 35,
  display: "flex",
  paddingInline: "16px",
  pointerEvents: "none",
  "@media print": { display: "none" },
} as const;

export const stripRow = {
  t: css({ ...stripBase, top: "max(16px, env(safe-area-inset-top))", alignItems: "flex-start" }),
  b: css({ ...stripBase, bottom: "max(16px, env(safe-area-inset-bottom))", alignItems: "flex-end" }),
};

export const stripCol = {
  l: css({ justifyContent: "flex-start" }),
  c: css({ justifyContent: "center" }),
  r: css({ justifyContent: "flex-end" }),
};

// Docked: the island stands at the left edge, the full height of the screen less the gaps.
export const dockStrip = css({
  position: "fixed",
  top: "16px",
  left: "16px",
  bottom: "16px",
  zIndex: 35,
  display: "flex",
  pointerEvents: "none",
  "@media print": { display: "none" },
});

/*
 * A card like the others, following the theme: white in light, the card gray in
 * dark — never always-black.
 *
 * Opening stretches the circle into the panel, and pinning stretches the panel
 * into the sidebar. The corner stays at 24px (a full circle at the closed size),
 * so only width and height change, together on the drawer curve: it reads as
 * one shape growing. Closing runs faster (260ms ease-out) than opening (380ms
 * drawer). Nothing animates until `data-animate`, so the first paint shows the
 * saved state as it is. Reduced motion: the size simply changes.
 */
export const island = css({
  position: "relative",
  pointerEvents: "auto",
  overflow: "hidden",
  background: "var(--colors-admin-surface)",
  color: "var(--colors-admin-text)",
  boxShadow: "var(--shadows-admin-md)",
  borderRadius: "24px",
  // Docked, it is part of the page: the soft shadow of the other cards, not a floating one.
  "&[data-docked]": { boxShadow: "var(--shadows-admin-sm)" },
  _motionSafe: {
    "&[data-animate]": { transition: "width token(durations.adminPanelExit) token(easings.adminOut), height token(durations.adminPanelExit) token(easings.adminOut)" },
    "&[data-animate]:is([data-open], [data-docked])": {
      transition: "width token(durations.adminPanel) token(easings.adminDrawer), height token(durations.adminPanel) token(easings.adminDrawer), box-shadow token(durations.adminPanel) ease",
    },
  },
});

// The circle: the whole closed island is this one button. It also takes the drag.
export const pill = css({
  position: "absolute",
  inset: 0,
  display: "grid",
  placeItems: "center",
  border: 0,
  padding: 0,
  background: "transparent",
  color: "inherit",
  cursor: "pointer",
  touchAction: "none",
  WebkitTouchCallout: "none",
  transition: "opacity token(durations.adminFast) ease",
  "&[data-dragging]": { cursor: "grabbing" },
  ":is([data-open], [data-docked]) > &": { opacity: 0, pointerEvents: "none", visibility: "hidden" },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-3px", borderRadius: "24px" },
});

/*
 * Open, the content keeps the panel's width from the start, so nothing reflows
 * while the shape grows around it; it fades in once the shape is mostly there,
 * and out at once on closing. Docked, it fills the sidebar: the menu at the top,
 * theme and account at the bottom.
 */
export const panel = css({
  position: "absolute",
  top: 0,
  left: 0,
  display: "grid",
  gap: "12px",
  padding: "12px",
  maxHeight: "calc(100dvh - 32px)",
  overflowY: "auto",
  overscrollBehavior: "contain",
  scrollbarWidth: "none",
  opacity: 0,
  visibility: "hidden",
  transition: "opacity 100ms ease, visibility 0ms linear 100ms",
  "[data-open] > &": { opacity: 1, visibility: "visible", transition: "opacity token(durations.adminBase) ease 120ms, visibility 0ms" },
  // It opens toward the screen: a bottom island grows upward, a right one grows leftward.
  "[data-row=b]:not([data-docked]) > &": { top: "auto", bottom: 0 },
  "[data-col=r]:not([data-docked]) > &": { left: "auto", right: 0 },
  "[data-docked] > &": {
    right: 0,
    bottom: 0,
    maxHeight: "none",
    display: "flex",
    flexDirection: "column",
    opacity: 1,
    visibility: "visible",
    overflowX: "hidden",
    transition: "none",
  },
});

// The head: the logo lockup and the sidebar's own controls, with a line under
// it. Roomier since 2026-11-10 (owner): 48px tall. (The line was removed for
// an hour and brought back, owner's call.) Inside the box the logo sits 14px
// in, 4px right of the icon circles below, as on the approved preview.
//
// The head: no box since 2026-11-12 (owner: the tinted box went), and the
// sign-in card's plum dots in the sidebar's top-right corner instead
// (brand.tsx cornerDotsClass, drawn by Island.tsx as the head's first child,
// reaching out over the panel's 12px padding to the card's own corner). The
// content sits above the dots. The narrow rail draws no dots.
export const headRow = css({
  position: "relative",
  display: "flex",
  alignItems: "center",
  gap: "10px",
  padding: "10px 8px 10px 10px", // was 14 12 14 14 (owner, 2026-11-12: tighter)
  minHeight: "48px",
  flexShrink: 0,
  "& > :not([data-dots])": { position: "relative" },
  "[data-slim] &": { padding: 0 },
});

/** Where the head's dots sit: from the card's top-right corner (the panel's
 *  12px padding pulled back), as big as the sign-in card's. */
export const headDots = css({ top: "-12px", right: "-12px", width: "230px", height: "130px" });

// The head's button beside the logo (Narrow on the desktop sidebar, Close on
// the floating menu). Always at full strength since 2026-11-10 (owner: "less
// quiet"); it used to sit at 35% until the pointer reached the sidebar.
export const headControls = css({
  display: "flex",
  flexShrink: 0,
});

// Words that the slim sidebar clips away fade as it narrows, so the cut edge never shows.
export const fadesInSlim = css({ whiteSpace: "nowrap", transition: "opacity token(durations.adminFast) ease", "[data-slim] &": { opacity: 0 } });

export const separator = css({ height: "1px", background: "var(--colors-admin-row-line)", marginInline: "4px", flexShrink: 0 });

// minmax(0, 1fr): without it a row grows to fit its label, and the slim sidebar
// could be scrolled sideways onto the words instead of showing the icons.
export const navList = css({ position: "relative", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "4px", listStyle: "none", margin: 0, padding: 0 });

// The current page's pill: one for the list, sliding to whichever row is current.
// Its offset is measured (group labels sit between rows), and set on the element.
export const navPill = css({
  position: "absolute",
  top: 0,
  left: 0,
  right: 0,
  height: "44px",
  borderRadius: "12px",
  // A very light grey (owner, 2026-11-11: "B. Lighter grey, even lighter"):
  // was fill-hover (0.10 / 0.13), the heaviest shape in the sidebar.
  background: "rgba(24,24,27,0.04)",
  _dark: { background: "rgba(255,255,255,0.05)" },
  pointerEvents: "none",
  // Hidden until Island measures the current row and shows it there.
  opacity: 0,
  "[data-animate] &": { _motionSafe: { transition: "transform token(durations.adminBase) token(easings.adminOut), opacity token(durations.adminFast) ease" } },
});

// A group label ("Content", "Site"): small and plain. In slim it fades but keeps
// its height, so the icons below never move up or down either.
export const groupLabel = css({
  padding: "14px 10px 2px", // + the list's 4px gaps = the canvas's 18px 10px 6px
  fontSize: "12px",
  fontWeight: 500,
  color: "var(--colors-admin-muted)",
  whiteSpace: "nowrap",
  transition: "opacity token(durations.adminFast) ease",
  "[data-slim] &": { opacity: 0 },
});

// "MAIN MENU" (owner, 2026-11-11): the list's heading, right under the line.
// Spaced capitals in the muted gray. It sits OUTSIDE the list, so the list's
// measured pill offsets never include it. -8px under it: the panel's 12px gap
// becomes the list's own 4px. In slim it folds away entirely (height 0 and a
// -12px margin that cancels the panel gap), on the sidebar's own curve, so
// the icons rise as the rail narrows instead of leaving a hole.
export const menuHeading = css({
  height: "22px",
  padding: "2px 10px",
  marginBottom: "-8px",
  overflow: "hidden",
  flexShrink: 0,
  fontSize: "13px", // 11px until the owner asked for it taller (2026-11-11)
  lineHeight: "18px",
  fontWeight: 600,
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  // Khmer: no letter-spacing (it pulls the stacked vowels apart), room for
  // the taller glyphs, and 15px (owner, 2026-11-12): at 13px Khmer read much
  // smaller than the English capitals.
  "[lang=km] &": { letterSpacing: 0, fontSize: "15px", height: "30px", lineHeight: "28px" },
  color: "var(--colors-admin-muted)",
  whiteSpace: "nowrap",
  transition: "opacity token(durations.adminFast) ease",
  "[data-animate] &": {
    _motionSafe: {
      transition:
        "opacity token(durations.adminFast) ease, height token(durations.adminPanel) token(easings.adminDrawer), padding token(durations.adminPanel) token(easings.adminDrawer), margin token(durations.adminPanel) token(easings.adminDrawer)",
    },
  },
  "[data-slim] &": { opacity: 0, height: 0, paddingBlock: 0, marginBottom: "-12px" },
});

export const navItem = css({
  position: "relative",
  display: "flex",
  alignItems: "center",
  gap: "12px",
  height: "44px",
  // The tile's centre sits 36px from the island's edge, like every other icon in it.
  paddingLeft: "8px",
  paddingRight: "12px",
  borderRadius: "12px",
  overflow: "hidden",
  whiteSpace: "nowrap",
  color: "var(--colors-admin-sub)",
  fontSize: "15px",
  fontWeight: 500,
  transition: "background-color token(durations.adminFast) ease, color token(durations.adminFast) ease, transform token(durations.adminPress) token(easings.adminOut)",
  _motionSafe: { "&:active": { transform: "scale(0.98)" } },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-2px" },
  // The sliding pill is the current row's background.
  "&[aria-current=page]": { color: "var(--colors-admin-text)" },
  "&:not([aria-current=page])": {
    _pointerHover: {
      background: "var(--colors-admin-fill)",
      color: "var(--colors-admin-text)",
      "& [data-tile]": { background: "var(--colors-admin-fill-hover)", color: "var(--colors-admin-text)" },
    },
  },
});

// The 32px icon tile (28px until 2026-11-11, owner: "icon a bit bigger"): soft gray at rest; the current page's turns into the AMS
// gradient (a second layer, `tileGlow`, that fades in over it). A CIRCLE
// since 2026-11-10 (owner; was an 8px-radius square), like the page tile.
export const tile = css({
  position: "relative",
  width: "32px",
  height: "32px",
  borderRadius: "999px",
  flex: "none",
  display: "grid",
  placeItems: "center",
  background: "var(--colors-admin-fill)",
  color: "var(--colors-admin-sub)",
  transition: "background-color token(durations.adminFast) ease, color token(durations.adminFast) ease",
  "[aria-current=page] &": { color: "#ffffff" },
});

export const tileGlow = css({
  position: "absolute",
  inset: 0,
  borderRadius: "999px",
  opacity: 0,
  transition: "opacity token(durations.adminBase) ease",
  "[aria-current=page] &": { opacity: 1 },
});

// A count beside a label (support for e.g. stories in review; nothing feeds it yet).
export const navCount = css({
  marginLeft: "auto",
  minWidth: "22px",
  height: "22px",
  paddingInline: "6px",
  borderRadius: "999px",
  background: "var(--colors-admin-danger-fill)",
  color: "#ffffff",
  display: "inline-grid",
  placeItems: "center",
  fontSize: "12px",
  fontWeight: 600,
  fontVariantNumeric: "tabular-nums",
  transition: "opacity token(durations.adminFast) ease",
  "[data-slim] &": { opacity: 0 },
});

// In the slim sidebar the count has no room, so a dot on the tile's corner says something is waiting.
export const slimDot = css({
  position: "absolute",
  top: "3px",
  left: "34px",
  width: "8px",
  height: "8px",
  borderRadius: "999px",
  background: "var(--colors-admin-danger-fill)",
  boxShadow: "0 0 0 2px var(--colors-admin-surface)",
  opacity: 0,
  transition: "opacity token(durations.adminFast) ease",
  "[data-slim] &": { opacity: 1 },
});

// The slim sidebar's foot: the theme stacked, then the person, centred on the icon column.
export const slimFoot = css({ display: "grid", justifyItems: "center", gap: "8px" });

/** A round 30px ghost button (the head's Pin / Unpin / Narrow / Close / Expand). */
/** The head's one button beside the logo (Narrow on the desktop sidebar, Close
 *  on the floating menu). It was a stacked pair of 24 x 22 until the float
 *  mode left the desktop (2026-11-10); then a 28px bare circle; then a 34px
 *  grey-filled circle; now 34px and quiet again, with the gradient ring on
 *  hover (see below). */
export const headButtonSm = css({
  width: "34px",
  height: "34px",
  flex: "none",
  display: "grid",
  placeItems: "center",
  borderRadius: "999px",
  padding: 0,
  cursor: "pointer",
  // QUIET at rest (owner, 2026-11-10): no fill, a grey icon. Pointed at, it
  // takes the expand button's look: a 2px red -> plum gradient ring on the
  // card colour, the icon in full ink. The transparent 2px border is there at
  // rest too, so the ring appearing moves nothing.
  border: "2px solid transparent",
  // A soft gray circle at rest since 2026-11-11 (owner's pick "E"): bare, it
  // read as a stray mark beside the logo rather than a button.
  background: "var(--colors-admin-fill)",
  color: "var(--colors-admin-sub)",
  transition: "color token(durations.adminFast) ease, transform token(durations.adminPress) token(easings.adminOut)",
  _pointerHover: {
    color: "var(--colors-admin-text)",
    background:
      "linear-gradient(var(--colors-admin-surface), var(--colors-admin-surface)) padding-box, linear-gradient(135deg, var(--colors-admin-mark-from), var(--colors-admin-mark-to)) border-box",
  },
  _motionSafe: { "&:active": { transform: "scale(0.95)" } },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
});

/** Narrowed to icons, the top of the rail is the EXPAND button, always
 *  visible (owner, 2026-11-10: a logo that turns into a button on hover was
 *  too hidden; a round button clipped on the rail's edge broke the floating
 *  card's shape). In the logo's red -> plum, but as a gradient RING on the
 *  card colour with the » drawn in the full gradient, so it never reads like
 *  the current page's SOLID gradient circle a row below. Hover adds a faint
 *  tint inside. 40px, centred
 *  on the icon column. The » is a gradient masked by the arrow's shape. */
export const slimExpandButton = css({
  width: "40px",
  height: "40px",
  display: "grid",
  placeItems: "center",
  padding: 0,
  borderRadius: "999px",
  cursor: "pointer",
  // A red -> plum BORDER on the card colour (owner, 2026-11-10; it was a
  // tinted fill): two background layers, the card colour inside the padding
  // box and the gradient under the 2px transparent border. Hover adds a
  // faint tint inside.
  border: "2px solid transparent",
  background:
    "linear-gradient(var(--colors-admin-surface), var(--colors-admin-surface)) padding-box, linear-gradient(135deg, var(--colors-admin-mark-from), var(--colors-admin-mark-to)) border-box",
  transition: "background token(durations.adminFast) ease, transform token(durations.adminPress) token(easings.adminOut)",
  _pointerHover: {
    background:
      "linear-gradient(135deg, color-mix(in srgb, var(--colors-admin-mark-from) 8%, var(--colors-admin-surface)), color-mix(in srgb, var(--colors-admin-mark-to) 8%, var(--colors-admin-surface))) padding-box, linear-gradient(135deg, var(--colors-admin-mark-from), var(--colors-admin-mark-to)) border-box",
  },
  _motionSafe: { "&:active": { transform: "scale(0.95)" } },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
});

/** The » inside it: the logo gradient, cut to the arrow's shape. */
export const slimExpandArrow = css({
  width: "18px",
  height: "18px",
  display: "block",
  background: "linear-gradient(135deg, var(--colors-admin-mark-from), var(--colors-admin-mark-to))",
  maskImage: "url(\"data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22black%22 stroke-width=%222.4%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Cpath d=%22M6 17l5-5-5-5 M13 17l5-5-5-5%22/%3E%3C/svg%3E\")",
  WebkitMaskImage: "url(\"data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22black%22 stroke-width=%222.4%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22%3E%3Cpath d=%22M6 17l5-5-5-5 M13 17l5-5-5-5%22/%3E%3C/svg%3E\")",
  maskSize: "contain",
  WebkitMaskSize: "contain",
  maskRepeat: "no-repeat",
  WebkitMaskRepeat: "no-repeat",
  maskPosition: "center",
  WebkitMaskPosition: "center",
});
