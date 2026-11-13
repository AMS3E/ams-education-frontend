import { css } from "@/styled-system/css";

/* -------------------------------------------------------------------------- *
 * The OUTLINED field look (owner, 2026-11-11: "our input fields look weak",
 * after a reference form): bold labels, a real 1px border you can see on
 * white, a teal ring on focus, 42px tall.
 *
 * COMPACT since 2026-11-12 (owner's pick "D · Blend, no lines" off the
 * work-tool preview, ERPNext + Vercel dashboard as the references): 34px,
 * radius 6, 14px text, 13px medium labels, the same teal glow on focus.
 * Outlined since earlier that day (owner's pick "B" off a
 * side-by-side preview): ui.tsx builds Input / Textarea / fieldClass /
 * Field's label from these classes, SearchInput uses `fieldBox`. Use them
 * directly only for a box that holds more than a bare input (sign-in's icon
 * fields, the New program web address).
 *
 * Exported as finished classes, not style objects: Panda extracts styles
 * statically, and a style object spread across files may not be resolved.
 * -------------------------------------------------------------------------- */

const focusRing = { borderColor: "var(--colors-admin-focus)", boxShadow: "0 0 0 3px var(--colors-admin-accent-tint)" } as const;

/** The box: border, radius, background, focus ring (on the element itself or
 *  on anything inside it, so a wrapper with an icon or prefix lights up too). */
export const fieldBox = css({
  borderRadius: "6px",
  border: "1px solid var(--colors-admin-border-strong)",
  background: "var(--colors-admin-surface)",
  transition: "border-color token(durations.adminFast) ease, box-shadow token(durations.adminFast) ease",
  _dark: { background: "var(--colors-admin-canvas)" },
  _pointerHover: { borderColor: "var(--colors-admin-muted)" },
  _focus: focusRing,
  _focusWithin: focusRing,
});

/** A text input's insides; use with `fieldBox` on the same element. */
export const fieldControl = css({
  width: "100%",
  // Grows with the admin text size (admin-text.css, 2026-11-12).
  height: "calc(34px * var(--admin-text, 1))",
  padding: "0 11px",
  fontFamily: "inherit",
  fontSize: "14px",
  color: "var(--colors-admin-text)",
  outline: "none",
  _placeholder: { color: "var(--colors-admin-faint)" },
  _disabled: { opacity: 0.6, cursor: "not-allowed" },
  // 16px on phones so iOS does not zoom the page into the field.
  "@media (pointer: coarse)": { fontSize: "16px" },
});

/** A bare input sitting inside a `fieldBox` wrapper (beside an icon or a
 *  prefix): no border or background of its own. */
export const fieldInner = css({
  flex: 1,
  minWidth: 0,
  height: "100%",
  padding: 0,
  border: 0,
  outline: "none",
  background: "transparent",
  fontFamily: "inherit",
  fontSize: "14px",
  color: "var(--colors-admin-text)",
  _placeholder: { color: "var(--colors-admin-faint)" },
  _disabled: { opacity: 0.6, cursor: "not-allowed" },
  "@media (pointer: coarse)": { fontSize: "16px" },
});

export const fieldLabelRow = css({ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "8px", marginBottom: "5px" });
export const fieldLabel = css({ fontSize: "13px", fontWeight: 500, color: "var(--colors-admin-text)", whiteSpace: "nowrap" });
export const fieldOptional = css({ fontSize: "12px", fontWeight: 400, color: "var(--colors-admin-muted)", whiteSpace: "nowrap" });
export const fieldHint = css({ display: "block", fontSize: "12px", lineHeight: 1.5, marginTop: "5px", color: "var(--colors-admin-muted)" });
