"use client";

import { useEffect, useRef, useState, type CSSProperties, type FocusEventHandler, type MouseEventHandler, type ReactNode } from "react";
import { css, cx } from "@/styled-system/css";
import { ac, statusColors, type Status } from "./tokens";
import { Icon, type IconName } from "./icons";
import { SegThumb } from "./SegThumb";
import { fieldBox, fieldControl, fieldLabel, fieldHint, fieldOptional } from "./fieldLook";
import { useT } from "./i18n";

// Shared admin primitives — the layer every screen inherits, so a change here
// is a change everywhere. That is the point: the restyle replaces THESE, not
// twelve screens one at a time.
//
// The visual language (2026-11-05) is the AMS Facebook Tool's: a gray ground,
// white cards that float on it by shadow alone (radius 16, no border), pill
// buttons and switches, one blue for actions, short ease-out motion, hover only
// on real pointers (`_pointerHover`). Spec: docs/admin-design-system.md.
//
// Structure comes from static `css()`; anything runtime-varying is applied
// inline, because Panda only extracts static css() objects. Since the tokens
// are now CSS variables, inline is no longer a barrier to theming.

/* ========================================================================== *
 * Focus — one ring, everywhere. Offset by 2px so it stays visible even on an
 * accent-filled button, where ring and fill are the same hue.
 * ========================================================================== */

const focusRing = css({
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
});

/* ========================================================================== *
 * Surfaces
 * ========================================================================== */

// A CARD: white, radius 16, a soft shadow and NO border — it floats on the
// gray ground by its shadow alone (FB `card`). In dark the shadow becomes a
// faint light ring, since nothing shows a shadow on near-black.
//
// History: this was a flat edge-to-edge block (the Aurora "panel" era, when
// panels butted against each other and rules did the dividing). The 2026-11-05
// restyle put space back between pieces, so the card is back.
const surfaceBase = css({
  background: "var(--colors-admin-surface)",
  borderRadius: "16px",
  boxShadow: "var(--shadows-admin-sm)",
  overflow: "hidden",
});

// A card you click lifts a little on a real pointer (FB `cardHover`).
const surfaceHoverable = css({
  transition: "box-shadow token(durations.adminBase) token(easings.adminOut)",
  _pointerHover: { boxShadow: "var(--shadows-admin-card-hover)" },
});

/** The workhorse container. `hover` adds lift — TRUE for cards you click,
 *  FALSE for cards you work inside (a form lifting under your cursor is
 *  jittery). */
export function Surface({
  children,
  className,
  style,
  hover = false,
  form = false,
}: {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  hover?: boolean;
  /** The card is a form (an edit panel): its buttons take the form look. */
  form?: boolean;
}) {
  return (
    <div className={cx(surfaceBase, hover ? surfaceHoverable : undefined, className)} style={style} data-form={form ? "" : undefined}>
      {children}
    </div>
  );
}

/** Aliases kept so screens still compile while the roll-out proceeds. New code
 *  should use Surface. */
export const BentoCard = Surface;
export const Card = Surface;

/** Card header: title, optional subtitle, optional right-hand actions. The
 *  subtitle is Aurora's move and earns its space — it says what the list or
 *  number actually measures, which a bare title never does. */
export function CardHeader({
  title,
  sub,
  actions,
  className,
}: {
  title: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        css({ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "16px", padding: "20px 24px 14px" }),
        className,
      )}
    >
      <div className={css({ minWidth: 0 })}>
        <div className={css({ fontSize: "17px", fontWeight: 600, letterSpacing: "-0.01em", lineHeight: 1.3, "[lang=km] &": { letterSpacing: 0 } })}>{title}</div>
        {sub ? (
          <div className={css({ fontSize: "13px", marginTop: "2px" })} style={{ color: ac.muted }}>
            {sub}
          </div>
        ) : null}
      </div>
      {actions ? <div className={css({ display: "flex", alignItems: "center", gap: "8px", flex: "none" })}>{actions}</div> : null}
    </div>
  );
}

/** Page heading used at the top of each screen: a 34px title and one line
 *  under it (FB featureTitle / featureDescription). */
export function PageTitle({
  title,
  sub,
  eyebrow,
  inline = false,
}: {
  title: ReactNode;
  sub?: ReactNode;
  eyebrow?: ReactNode;
  /** The subtitle on the title's own line, after it (owner, 2026-11-12, for
   *  the list pages: Articles, Programs, Media and their section tabs). It
   *  wraps under the title only when the row runs out of room. */
  inline?: boolean;
}) {
  return (
    <div
      className={
        inline
          ? css({ display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: "14px", rowGap: "2px", minWidth: 0 })
          : css({ display: "grid", gap: "4px", minWidth: 0 })
      }
    >
      {/* A line ABOVE the title (the dashboard's date, owner 2026-11-11),
          in the subtitle's voice. */}
      {eyebrow ? (
        // A small gap under it (owner, 2026-11-11): 2px + the grid's 4px =
        // 6px, room for Khmer vowels that rise above the capitals (the ី in
        // ស្តី). Line-height 1.2 drops the extra leading under the letters.
        <p className={css({ fontSize: "15px", lineHeight: 1.2, margin: 0, marginBottom: "2px" })} style={{ color: ac.sub }}>
          {eyebrow}
        </p>
      ) : null}
      <h1
        className={css({
          fontSize: "34px",
          fontWeight: 650,
          letterSpacing: "-0.03em",
          lineHeight: 1.05,
          margin: 0,
          "[lang=km] &": { letterSpacing: 0 },
          "@media (max-width: 760px)": { fontSize: "28px" },
        })}
      >
        {title}
      </h1>
      {sub ? (
        <p className={css({ fontSize: "15px", lineHeight: 1.5, margin: 0, textWrap: "pretty" })} style={{ color: ac.sub }}>
          {sub}
        </p>
      ) : null}
    </div>
  );
}

export interface Crumb {
  label: string;
  /** Omit on the last entry — the page you are on is not a link to itself. */
  href?: string;
}

/** Breadcrumb — the cheapest orientation cue on a screen reached from a grouped
 *  sidebar, which is why Phoenix leads every working page with one. The trail
 *  mirrors the sidebar's groups (Overview / Content / Site), so the first crumb
 *  is a heading rather than a destination and carries no href. */
export function Breadcrumb({ trail }: { trail: Crumb[] }) {
  const t = useT();
  return (
    <nav
      aria-label={t("core.ui.breadcrumb")}
      className={css({ display: "flex", alignItems: "center", gap: "7px", fontSize: "12.5px", marginBottom: "10px", flexWrap: "wrap" })}
    >
      {trail.map((c, i) => {
        const last = i === trail.length - 1;
        return (
          <span key={`${c.label}-${i}`} className={css({ display: "inline-flex", alignItems: "center", gap: "7px" })}>
            {i > 0 ? <Icon name="chevronRight" size={12} strokeWidth={2} style={{ color: ac.faint }} /> : null}
            {c.href && !last ? (
              <a href={c.href} className={css({ _hover: { textDecoration: "underline" } })} style={{ color: ac.muted }}>
                {c.label}
              </a>
            ) : (
              <span style={{ color: last ? ac.text : ac.muted }}>{c.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}

/** The top of a screen: a 34px title, one line under it, and the actions at
 *  the right (FB featureHead). It sits on the gray ground, not in a card.
 *  No icon tile (owner, 2026-11-11): the sidebar already shows where you are. */
export function PageHeader({
  trail,
  title,
  sub,
  eyebrow,
  actions,
  inlineSub = false,
}: {
  trail?: Crumb[];
  title: ReactNode;
  sub?: ReactNode;
  /** See PageTitle `inline`. */
  inlineSub?: boolean;
  /** A small line above the title (see PageTitle). */
  eyebrow?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    // data-page-header: AdminShell fades in what FOLLOWS the header on a page
    // change, and leaves the header itself still.
    <div data-page-header className={css({ marginBottom: "20px" })}>
      {trail?.length ? <Breadcrumb trail={trail} /> : null}
      <div className={css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", flexWrap: "wrap" })}>
        {/* Grows and shrinks (basis 360px) so a long subtitle WRAPS beside the
            actions instead of pushing them onto a line of their own. */}
        <div className={css({ minWidth: 0, flex: "1 1 360px" })}>
          <PageTitle title={title} sub={sub} eyebrow={eyebrow} inline={inlineSub} />
        </div>
        {actions ? (
          <div className={css({ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" })}>{actions}</div>
        ) : null}
      </div>
    </div>
  );
}

/** Diagonal-stripe placeholder standing in for real media. */
export function SkelTile({
  radius = "8px",
  className,
  style,
  children,
}: {
  radius?: string;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  return (
    <div
      className={className}
      style={{
        background: ac.skeleton,
        borderRadius: radius,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/* ========================================================================== *
 * Buttons
 * ========================================================================== */

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "dangerGhost";
/** sm 30px · md 36px · lg 40px (the article editor's 40px bars). */
export type ButtonSize = "sm" | "md" | "lg";

// Buttons come in TWO families, picked by where they sit (owner, 2026-11-12:
// "one is button in form and the other is button outside of form"):
//
//   OUTSIDE a form (page headers, toolbars, empty states, cards): PILLS,
//   fully round, 36px (30 sm, 40 lg), 14px, a gray see-through secondary.
//   INSIDE a form (anything under an element marked `data-form`: Dialog,
//   Drawer, ConfirmDialog, FormCard, Popover, the edit side panels, the
//   article editor): the work-tool look, radius 6, 32px (28 sm, 40 lg),
//   13.5px, a white secondary with a thin edge.
//
// One button, two looks: the `[data-form] &` rules below switch it, so a
// screen never chooses. Put `data-form` (or <FormArea>) on a new form's
// container. A slight press-scale where motion is welcome, hover only on a
// real pointer. The pill switches and tabs (Segmented, segButton, PageTabs)
// are not buttons and keep their own shape.
const buttonBase = css({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "6px",
  borderRadius: "999px",
  "[data-form] &": { borderRadius: "6px" },
  fontFamily: "inherit",
  fontWeight: 500,
  lineHeight: 1,
  whiteSpace: "nowrap",
  cursor: "pointer",
  border: 0,
  transition: "background-color token(durations.adminFast) ease, color token(durations.adminFast) ease, border-color token(durations.adminFast) ease, box-shadow token(durations.adminFast) ease, opacity token(durations.adminFast) ease, filter token(durations.adminFast) ease, transform token(durations.adminPress) token(easings.adminOut)",
  _motionSafe: { "&:not(:disabled):active": { transform: "scale(0.97)" } },
  _disabled: { opacity: 0.5, cursor: "not-allowed" },
});

const SIZES: Record<ButtonSize, string> = {
  // Heights follow the admin text size (admin-text.css), like the text.
  sm: css({ height: "calc(30px * var(--admin-text, 1))", padding: "0 12px", fontSize: "13px", "[data-form] &": { height: "calc(28px * var(--admin-text, 1))", padding: "0 10px" } }),
  md: css({ height: "calc(36px * var(--admin-text, 1))", padding: "0 16px", fontSize: "14px", "[data-form] &": { height: "calc(32px * var(--admin-text, 1))", padding: "0 12px", fontSize: "13.5px" } }),
  lg: css({ height: "40px", padding: "0 18px", fontSize: "14px", "[data-form] &": { padding: "0 16px" } }),
};

/** Square footprints for the icon-only button, per size (round outside a
 *  form, radius 6 inside one, from buttonBase). */
const ICON_SIZES: Record<ButtonSize, string> = {
  sm: css({ width: "30px", height: "30px", "[data-form] &": { width: "28px", height: "28px" } }),
  md: css({ width: "36px", height: "36px", "[data-form] &": { width: "32px", height: "32px" } }),
  lg: css({ width: "40px", height: "40px" }),
};
const ICON_PX: Record<ButtonSize, number> = { sm: 15, md: 16, lg: 17 };

const VARIANTS: Record<ButtonVariant, string> = {
  primary: css({
    background: "var(--colors-admin-accent)",
    color: "var(--colors-admin-accent-fg)",
    _pointerHover: { opacity: 0.9 },
  }),
  // Outside a form: the gray see-through pill (FB neutral), reads on the
  // ground and on a card. Inside one: white with a thin edge (the Vercel
  // dashboard's secondary).
  secondary: css({
    background: "var(--colors-admin-fill)",
    color: "var(--colors-admin-text)",
    _pointerHover: { background: "var(--colors-admin-fill-hover)" },
    "[data-form] &": {
      background: "var(--colors-admin-surface)",
      boxShadow: "inset 0 0 0 1px var(--colors-admin-border-strong)",
      _pointerHover: { background: "var(--colors-admin-fill)" },
    },
  }),
  ghost: css({
    background: "transparent",
    color: "var(--colors-admin-sub)",
    _pointerHover: { background: "var(--colors-admin-fill)", color: "var(--colors-admin-text)" },
  }),
  danger: css({
    background: "var(--colors-admin-danger-fill)",
    color: "#FFFFFF",
    _pointerHover: { opacity: 0.9 },
  }),
  // The quiet destructive action ("Move to trash…", "Delete file…"): red
  // words, no fill until pointed at. It sits at the LEFT of a footer or under
  // a panel, away from Save, so it never reads as the main action.
  dangerGhost: css({
    background: "transparent",
    color: "var(--colors-admin-danger)",
    _pointerHover: { background: "var(--colors-admin-danger-tint)" },
  }),
};

/** The button's classes without the <button>. For things that must be a real
 *  link — next/link, an <a download> — so navigation keeps working (middle
 *  click, open in new tab) while looking identical. */
export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", extra?: string): string {
  return cx(buttonBase, SIZES[size], VARIANTS[variant], focusRing, extra);
}

/** `ref` passes straight through (React 19: a ref is an ordinary prop) — the
 *  confirm box focuses its Cancel button that way. `busy` swaps the left icon
 *  for a `Spinner` (pair it with `disabled` and a "Saving…" label). */
export function Button({
  children,
  variant = "secondary",
  size = "md",
  icon,
  iconRight,
  busy = false,
  className,
  ...rest
}: {
  children?: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconRight?: IconName;
  busy?: boolean;
  className?: string;
} & React.ComponentProps<"button">) {
  const px = size === "sm" ? 14 : 16;
  return (
    <button type="button" data-variant={variant} className={cx(buttonBase, SIZES[size], VARIANTS[variant], focusRing, className)} {...rest}>
      {busy ? <Spinner size={px - 2} /> : icon ? <Icon name={icon} size={px} strokeWidth={2} /> : null}
      {children}
      {iconRight ? <Icon name={iconRight} size={px} strokeWidth={2} /> : null}
    </button>
  );
}

/** The round icon button's classes without the <button>, for a real link
 *  (an <a target="_blank"> preview) that must look the same. */
export function iconButtonClass(variant: ButtonVariant = "ghost", size: ButtonSize = "md", extra?: string): string {
  return cx(buttonBase, VARIANTS[variant], ICON_SIZES[size], focusRing, css({ padding: 0, flex: "none" }), extra);
}

/** Round icon-only button — row actions, card overflow menus, × on panels. */
export function IconButton({
  name,
  label,
  size = "md",
  variant = "ghost",
  iconSize,
  className,
  ...rest
}: {
  name: IconName;
  /** Required: an icon with no text needs an accessible name. */
  label: string;
  size?: ButtonSize;
  variant?: ButtonVariant;
  /** Overrides the icon's size for the button size (rarely needed). */
  iconSize?: number;
  className?: string;
} & React.ComponentProps<"button">) {
  return (
    <button type="button" aria-label={label} title={label} className={iconButtonClass(variant, size, className)} {...rest}>
      <Icon name={name} size={iconSize ?? ICON_PX[size]} strokeWidth={1.9} />
    </button>
  );
}

/* -------------------------------------------------------------------------- *
 * Text button — a button (or link) that reads as words: "Remove", "Show
 * more", "See all", a table row's Edit · View. Underlines when pointed at.
 * For a small action beside or under something that a 30px pill would
 * outweigh (two of them under a thumbnail).
 * -------------------------------------------------------------------------- */

export type TextTone = "accent" | "ink" | "muted" | "danger" | "picture";
export type TextSize = "sm" | "md";

const textButtonBase = css({
  display: "inline-flex",
  alignItems: "center",
  gap: "5px",
  padding: 0,
  border: 0,
  background: "transparent",
  fontFamily: "inherit",
  lineHeight: 1.3,
  whiteSpace: "nowrap",
  cursor: "pointer",
  _pointerHover: { textDecoration: "underline", textUnderlineOffset: "2px" },
  _disabled: { opacity: 0.5, cursor: "default", textDecoration: "none" },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px", borderRadius: "4px" },
});

const TEXT_SIZES: Record<TextSize, string> = {
  /** Captions and under-picture actions. */
  sm: css({ fontSize: "12.5px", fontWeight: 600 }),
  /** Row actions, "See all", standalone links. */
  md: css({ fontSize: "13.5px", fontWeight: 500 }),
};

const TEXT_TONES: Record<TextTone, string> = {
  accent: css({ color: "var(--colors-admin-accent-text)" }),
  ink: css({ color: "var(--colors-admin-text)" }),
  muted: css({ color: "var(--colors-admin-muted)", _pointerHover: { color: "var(--colors-admin-text)" } }),
  danger: css({ color: "var(--colors-admin-danger)" }),
  // White on a dark picture card (the program header).
  picture: css({ color: "#ffffff", _focusVisible: { outlineColor: "#ffffff" } }),
};

/** The text button's classes, for a real link (next/link) that must match. */
export function textButtonClass(tone: TextTone = "accent", size: TextSize = "md", extra?: string): string {
  return cx(textButtonBase, TEXT_SIZES[size], TEXT_TONES[tone], extra);
}

export function TextButton({
  children,
  tone = "accent",
  size = "md",
  icon,
  className,
  ...rest
}: {
  children: ReactNode;
  tone?: TextTone;
  size?: TextSize;
  icon?: IconName;
  className?: string;
} & React.ComponentProps<"button">) {
  return (
    <button type="button" className={textButtonClass(tone, size, className)} {...rest}>
      {icon ? <Icon name={icon} size={size === "sm" ? 13 : 15} strokeWidth={2} /> : null}
      {children}
    </button>
  );
}

/* -------------------------------------------------------------------------- *
 * DeleteButton — THE way to delete or trash anything (owner, 2026-11-12:
 * "two-step ... a standard for all delete as a whole"). No confirm box: the
 * first click ARMS it (solid red, "Click again to …") for 3 seconds; a
 * second click inside that window does it. It disarms on its own, when it
 * loses focus, and on Escape, so a stray click never deletes.
 *
 * Looks: "button" (outlined, red icon + words: dialog footers and side
 * panels), "text" (red words: a table row's Trash), "icon" (a bordered square
 * that widens to its words when armed), "picture" (the dark square on a
 * thumbnail). `busy` shows the spinner and `busyLabel` while the write runs;
 * a refusal is the caller's to show (next to the button or as a Toast).
 * -------------------------------------------------------------------------- */

export type DeleteLook = "button" | "text" | "icon" | "picture";

/** The armed (second-click) state. Its own hover keeps the red fill, a shade
 *  darker: the look's plain hover (a pale tint) used to win while the pointer
 *  sat on the button, leaving white words on pale pink (2026-11-12). */
const deleteArmed = {
  background: "var(--colors-admin-danger-fill)",
  color: "#FFFFFF",
  boxShadow: "none",
  textDecoration: "none",
  _pointerHover: {
    background: "color-mix(in srgb, var(--colors-admin-danger-fill) 86%, #000000)",
    color: "#FFFFFF",
    boxShadow: "none",
    textDecoration: "none",
  },
} as const;

const DELETE_LOOKS: Record<DeleteLook, string> = {
  button: css({
    background: "transparent",
    color: "var(--colors-admin-danger)",
    boxShadow: "inset 0 0 0 1px var(--colors-admin-border-strong)",
    _pointerHover: { background: "var(--colors-admin-danger-tint)", boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--colors-admin-danger) 45%, transparent)" },
    "&[data-armed]": deleteArmed,
  }),
  text: css({
    height: "auto",
    padding: "1px 0",
    background: "transparent",
    color: "var(--colors-admin-danger)",
    borderRadius: "4px",
    _pointerHover: { textDecoration: "underline", textUnderlineOffset: "2px" },
    // Armed: a pill with room for Khmer's stacked vowels, which a 1px pad and
    // the button's tight line-height clipped (owner, 2026-11-13). The negative
    // block margin cancels the extra padding so the row doesn't jump.
    "&[data-armed]": { ...deleteArmed, padding: "3px 10px", margin: "-3px 0", lineHeight: 1.6, borderRadius: "999px" },
  }),
  icon: css({
    padding: 0,
    background: "transparent",
    color: "var(--colors-admin-danger)",
    boxShadow: "inset 0 0 0 1px var(--colors-admin-border-strong)",
    _pointerHover: { background: "var(--colors-admin-danger-tint)" },
    "&[data-armed]": { ...deleteArmed, width: "auto", padding: "0 10px" },
  }),
  picture: css({
    padding: 0,
    background: "rgba(0,0,0,0.6)",
    color: "#FFFFFF",
    _pointerHover: { background: "rgba(0,0,0,0.8)" },
    _focusVisible: { outline: "2px solid #FFFFFF", outlineOffset: "2px" },
    "&[data-armed]": { ...deleteArmed, width: "auto", padding: "0 10px" },
  }),
};

export function DeleteButton({
  label,
  armedLabel: armedLabelProp,
  busyLabel,
  busy = false,
  disabled = false,
  onConfirm,
  look = "button",
  size = "md",
  icon = "trash",
  className,
}: {
  /** What it does, at rest: "Move to trash…", "Delete file…", "Trash". */
  label: string;
  /** While armed: "Click again to move to trash". */
  armedLabel?: string;
  busyLabel?: string;
  busy?: boolean;
  disabled?: boolean;
  onConfirm: () => void;
  look?: DeleteLook;
  size?: ButtonSize;
  icon?: IconName;
  className?: string;
}) {
  const t = useT();
  const armedLabel = armedLabelProp ?? t("core.ui.clickAgain");
  const [armed, setArmed] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const disarm = () => {
    window.clearTimeout(timer.current);
    setArmed(false);
  };
  const onClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    // Inside a clickable card (an episode tile) the click is ours alone.
    e.stopPropagation();
    if (busy || disabled) return;
    if (!armed) {
      setArmed(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setArmed(false), 3000);
      return;
    }
    disarm();
    onConfirm();
  };

  const compact = look === "icon" || look === "picture";
  const words = busy ? (busyLabel ?? label) : armed ? armedLabel : label;
  const px = size === "sm" ? 14 : 15;
  return (
    <button
      type="button"
      data-delete
      data-armed={armed ? "" : undefined}
      aria-label={compact ? words : undefined}
      title={compact && !armed ? label : undefined}
      disabled={disabled || busy}
      onClick={onClick}
      onBlur={disarm}
      onKeyDown={(e) => {
        if (e.key === "Escape" && armed) {
          e.stopPropagation();
          disarm();
        }
      }}
      className={cx(
        buttonBase,
        look === "text" ? css({ fontSize: "13.5px", fontWeight: 500, gap: "5px" }) : SIZES[size],
        compact ? ICON_SIZES[size] : undefined,
        DELETE_LOOKS[look],
        look === "picture" ? undefined : focusRing,
        className,
      )}
    >
      {busy ? <Spinner size={px - 2} /> : look === "text" ? null : <Icon name={icon} size={px} strokeWidth={2} />}
      {compact ? (armed || busy ? <span>{words}</span> : null) : words}
      <span aria-live="polite" className={css({ srOnly: true })}>
        {armed ? armedLabel : ""}
      </span>
    </button>
  );
}

/** The one spinner: a thin ring in the current text colour. Slows to a still
 *  ring under reduced motion (the busy label still says what is happening). */
export function Spinner({ size = 14 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className={css({
        display: "inline-block",
        flex: "none",
        borderRadius: "999px",
        border: "1.5px solid currentColor",
        borderTopColor: "transparent",
        animation: "adminSpin 700ms linear infinite",
        _motionReduce: { animation: "adminSpin 2s linear infinite" },
      })}
      style={{ width: size, height: size }}
    />
  );
}

/* ========================================================================== *
 * On a picture — controls that sit ON artwork, a thumbnail or the dark
 * full-screen viewer, where the card colours would vanish. White ink on a
 * see-through black (`dark`) or white (`glass`, on an already dark ground),
 * or a solid white pill (`white`, which reads on any poster colour). The
 * hex values here are deliberate: a photo has no theme.
 * ========================================================================== */

export type PictureTone = "dark" | "glass" | "white";

const pictureBase = css({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "6px",
  flex: "none",
  border: 0,
  // Round / pill on a page (the poster wall, a thumbnail); radius 6 inside
  // a form (the episode dialog's thumbnail), like every other button.
  borderRadius: "999px",
  "[data-form] &": { borderRadius: "6px" },
  fontFamily: "inherit",
  whiteSpace: "nowrap",
  cursor: "pointer",
  transition: "background-color token(durations.adminFast) ease",
  _disabled: { opacity: 0.5, cursor: "default" },
  _focusVisible: { outline: "2px solid #ffffff", outlineOffset: "2px" },
});

const PICTURE_TONES: Record<PictureTone, string> = {
  dark: css({ background: "rgba(0,0,0,0.6)", color: "#ffffff", _pointerHover: { background: "rgba(0,0,0,0.8)" } }),
  glass: css({ background: "rgba(255,255,255,0.16)", color: "#ffffff", _pointerHover: { background: "rgba(255,255,255,0.26)" } }),
  white: css({ background: "rgba(255,255,255,0.92)", color: "#18181b", boxShadow: "0 2px 8px rgba(0,0,0,0.2)", _pointerHover: { background: "#ffffff" } }),
};

const PICTURE_PILL = css({ height: "30px", padding: "0 11px", fontSize: "12.5px", fontWeight: 600 });

/** A text pill on a picture (the poster's Episode / Edit / View, the program
 *  card's Open on site). Classes only, so it can be a link or a button. */
export function pictureButtonClass(tone: PictureTone = "dark", extra?: string): string {
  return cx(pictureBase, PICTURE_TONES[tone], PICTURE_PILL, extra);
}

/** A round icon button on a picture: full screen, close the viewer, the
 *  thumbnail's Edit / Trash. */
export function PictureButton({
  name,
  label,
  tone = "dark",
  size = "sm",
  className,
  ...rest
}: {
  name: IconName;
  label: string;
  tone?: PictureTone;
  size?: ButtonSize;
  className?: string;
} & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(pictureBase, PICTURE_TONES[tone], ICON_SIZES[size], css({ padding: 0 }), className)}
      {...rest}
    >
      <Icon name={name} size={size === "lg" ? 20 : size === "md" ? 18 : 15} strokeWidth={2} />
    </button>
  );
}

/** A small label on a picture, not clickable: Draft / In review on a poster,
 *  the play mark on a video tile (icon only). `compact` is the thumbnail's
 *  corner tag (an episode's E4, its 24:10 run time): a tight rounded box. */
export function PictureLabel({
  children,
  icon,
  compact = false,
  className,
  style,
}: {
  children?: ReactNode;
  icon?: IconName;
  compact?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span
      className={cx(
        compact
          ? css({ display: "inline-block", padding: "3px 6px", borderRadius: "6px", fontSize: "11px", fontWeight: 600, lineHeight: 1, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", pointerEvents: "none" })
          : css({ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "4px", height: "24px", minWidth: "24px", borderRadius: "999px", fontSize: "12px", fontWeight: 500, whiteSpace: "nowrap", pointerEvents: "none" }),
        children && !compact ? css({ padding: "0 10px" }) : undefined,
        className,
      )}
      style={{ background: compact ? "rgba(0,0,0,0.72)" : "rgba(0,0,0,0.6)", color: "#ffffff", ...style }}
    >
      {icon ? <Icon name={icon} size={13} strokeWidth={2} /> : null}
      {children}
    </span>
  );
}

/** The "Replace" strip along the bottom of a picked picture. Hidden until the
 *  picture button is pointed at — the button shows it with
 *  `"& [data-swap]": { opacity: 1 }` in its hover — and always shown on touch
 *  screens, which have no hover. */
export function ReplaceStrip({ children }: { children?: ReactNode }) {
  const t = useT();
  return (
    <span
      data-swap
      aria-hidden
      className={css({
        position: "absolute",
        inset: "auto 8px 8px 8px",
        height: "26px",
        borderRadius: "6px",
        display: "grid",
        placeItems: "center",
        fontSize: "12px",
        fontWeight: 500,
        opacity: 0,
        transition: "opacity token(durations.adminFast) ease",
        "@media (hover: none)": { opacity: 1 },
      })}
      style={{ color: "#ffffff", background: "rgba(0,0,0,0.6)" }}
    >
      {children ?? t("core.ui.replace")}
    </span>
  );
}

/** A picture slot: a button in the picture's real shape that opens the media
 *  picker (program poster / background, episode thumbnail, an article's
 *  featured image). Radius 12, lifts when pointed at, shows its
 *  `ReplaceStrip`. The caller sets width, aspect ratio and the ground
 *  (`ac.surface3` behind a picture, `ac.fill` when empty) inline, and puts
 *  the `<img>` + `<ReplaceStrip />` or a `<PictureSlotEmpty />` inside. */
export const pictureSlotClass = css({
  position: "relative",
  flex: "none",
  display: "grid",
  placeItems: "center",
  padding: 0,
  border: 0,
  borderRadius: "8px",
  overflow: "hidden",
  fontFamily: "inherit",
  cursor: "pointer",
  transition: "box-shadow token(durations.adminFast) ease",
  _disabled: { cursor: "not-allowed", opacity: 0.6 },
  // Sits like real artwork: a hairline edge and a soft lift (the "Polished"
  // dialog, 2026-11-12); a little more lift when pointed at.
  boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.06), 0 6px 16px rgba(0,0,0,0.10)",
  _dark: { boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08), 0 6px 16px rgba(0,0,0,0.4)" },
  _pointerHover: { boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.06), 0 10px 24px rgba(0,0,0,0.16)", "& [data-swap]": { opacity: 1 } },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px", "& [data-swap]": { opacity: 1 } },
  "& > img": { position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", display: "block" },
});

/** What an empty picture slot says: the media icon, a line, an optional
 *  quieter line (the size it wants). */
export function PictureSlotEmpty({ label, hint }: { label?: string; hint?: ReactNode }) {
  const t = useT();
  return (
    <span className={css({ display: "grid", justifyItems: "center", gap: "6px", padding: "8px", fontSize: "13px", textAlign: "center" })} style={{ color: ac.muted }}>
      <Icon name="media" size={20} strokeWidth={1.8} />
      {label ?? t("core.ui.chooseOrUpload")}
      {hint ? (
        <span className={css({ fontSize: "11.5px", lineHeight: 1.35 })} style={{ color: ac.faint }}>
          {hint}
        </span>
      ) : null}
    </span>
  );
}

/** The frosted name bar along the bottom of a picture tile (the Programs
 *  wall, Media, the media picker). Since 2026-11-12 (owner's pick "2 ·
 *  Fading frost" off a preview) the glass has NO edge: the blur and the dark
 *  tint fade in from nothing, so the title grows out of the picture instead
 *  of sitting in a box. The fade happens in the bar's top padding: give it
 *  room (about 40px above the words). The words are not masked. */
export const FROSTED_BLUR = "blur(14px) saturate(1.3)";
const FROST_MASK = "linear-gradient(to top, #000 0%, #000 42%, transparent 100%)";

export const frostedBarClass = css({
  position: "absolute",
  left: 0,
  right: 0,
  bottom: 0,
  color: "#ffffff",
  "& > :not([data-frost])": { position: "relative" },
});

const frostLayer = css({
  position: "absolute",
  inset: 0,
  pointerEvents: "none",
  background: "linear-gradient(to top, rgba(20,20,24,0.55) 0%, rgba(20,20,24,0.42) 45%, rgba(20,20,24,0) 100%)",
  backdropFilter: "blur(14px) saturate(1.3)",
  maskImage: "linear-gradient(to top, #000 0%, #000 42%, transparent 100%)",
});

/** The bar itself: pass the layout (padding, type) as `className`; extra
 *  attributes (data-bar for a hover reveal) pass through. Safari's prefixed
 *  blur and mask go inline, which Panda would otherwise drop. */
export function FrostedBar({ children, className, style, ...rest }: { children: ReactNode; className?: string; style?: CSSProperties } & Omit<React.ComponentProps<"span">, "children" | "className" | "style">) {
  return (
    <span className={cx(frostedBarClass, className)} style={style} {...rest}>
      <span data-frost aria-hidden className={frostLayer} style={{ WebkitBackdropFilter: FROSTED_BLUR, WebkitMaskImage: FROST_MASK }} />
      {children}
    </span>
  );
}

/* ========================================================================== *
 * The add tile — the last cell of a picture grid ("Upload", "New program"):
 * a round icon on a quiet ground that turns accent when pointed at. The
 * caller sets the tile's shape (aspect ratio) with `className`.
 * ========================================================================== */

const addTileBase = css({
  width: "100%",
  display: "grid",
  placeItems: "center",
  alignContent: "center",
  gap: "10px",
  border: 0,
  padding: 0,
  fontFamily: "inherit",
  fontSize: "14px",
  fontWeight: 600,
  cursor: "pointer",
  color: "var(--colors-admin-sub)",
  _disabled: { opacity: 0.55, cursor: "default" },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-2px" },
  "& [data-add-icon]": { transition: "background-color token(durations.adminFast) ease, color token(durations.adminFast) ease" },
  _pointerHover: {
    color: "var(--colors-admin-text)",
    "& [data-add-icon]": { background: "var(--colors-admin-accent)", color: "var(--colors-admin-accent-fg)" },
  },
});

const ADD_GROUND = {
  fill: css({ background: "var(--colors-admin-fill)" }),
  surface: css({ background: "var(--colors-admin-surface)" }),
};
const ADD_ICON = {
  fill: css({ background: "var(--colors-admin-surface)" }),
  surface: css({ background: "var(--colors-admin-fill)" }),
};

export function AddTile({
  icon,
  label,
  onClick,
  ground = "fill",
  disabled = false,
  className,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  /** "fill" = the gray see-through ground (a wall of square tiles); "surface"
   *  = a white card (the Programs wall, whose tiles are cards). */
  ground?: "fill" | "surface";
  className?: string;
}) {
  return (
    // Classes, not inline colours: an inline background on the icon would beat
    // the accent the hover gives it.
    <button type="button" onClick={onClick} disabled={disabled} className={cx(addTileBase, ADD_GROUND[ground], className)}>
      <span data-add-icon className={cx(css({ width: "44px", height: "44px", borderRadius: "999px", display: "grid", placeItems: "center", color: "var(--colors-admin-text)" }), ADD_ICON[ground])}>
        <Icon name={icon} size={20} strokeWidth={2} />
      </span>
      {label}
    </button>
  );
}

/* ========================================================================== *
 * Form controls
 * ========================================================================== */

/** Fields: the OUTLINED look (owner's pick off a side-by-side preview,
 *  2026-11-12; it began on sign-in and the New program dialog after "our input
 *  fields look weak"). A real 1px border, 42px tall, 14.5px text, bold labels
 *  (`Field`), a teal glow on focus. The classes live in fieldLook.ts so the
 *  boxes that hold an icon or a prefix (sign-in, a web-address field) are
 *  built from the very same pieces. */
const controlBase = cx(fieldBox, fieldControl);

/** The same field, for screens that hand-roll a <select> or a trigger. */
export const fieldClass = controlBase;

/** A native <select> on the field geometry (2026-11-12). Native on purpose:
 *  inside a form the browser's own picker handles long lists and type-ahead
 *  best. The browser's own box ignores the field height and font metrics,
 *  which pushed Khmer names ("ធ្នូ") down and clipped them, and drew its own
 *  arrow; `appearance: none` + an explicit line box fix the first, and the
 *  menus' chevron replaces the arrow. `color-scheme` on :root keeps its popup
 *  dark in dark mode. */
export function Select({ className, children, ...rest }: React.ComponentProps<"select">) {
  return (
    <span className={css({ position: "relative", display: "block", minWidth: 0 })}>
      <select className={cx(controlBase, selectControl, className)} {...rest}>
        {children}
      </select>
      <span aria-hidden className={css({ position: "absolute", right: "10px", top: "50%", transform: "translateY(-50%)", display: "flex", pointerEvents: "none" })} style={{ color: ac.muted }}>
        <Icon name="chevronDown" size={16} strokeWidth={1.8} />
      </span>
    </span>
  );
}

const selectControl = css({
  appearance: "none",
  cursor: "pointer",
  paddingRight: "32px",
  lineHeight: "32px",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
});

/** `ref` passes straight through (React 19: a ref is an ordinary prop). */
export function Input({ className, ...rest }: React.ComponentProps<"input">) {
  return <input className={cx(controlBase, className)} {...rest} />;
}

export function Textarea({ className, rows = 4, ...rest }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      rows={rows}
      className={cx(controlBase, css({ height: "auto", padding: "8px 11px", lineHeight: 1.55, resize: "vertical" }), className)}
      {...rest}
    />
  );
}

/** A labelled field. `required` puts a red * after the label, `optional`
 *  the word "optional"; `info` is a (!) beside the label whose tip shows on
 *  hover or focus (for a note people need once, instead of a caption line);
 *  `hint` stays a caption under the field for what they need every time. */
export function Field({
  label,
  hint,
  required = false,
  optional = false,
  info,
  children,
  className,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  optional?: boolean;
  info?: string;
  children: ReactNode;
  className?: string;
}) {
  const t = useT();
  return (
    <label className={cx(css({ display: "block", minWidth: 0 }), className)}>
      <span className={css({ display: "flex", alignItems: "center", gap: "4px", marginBottom: "5px", minHeight: "18px" })}>
        <span className={cx(fieldLabel, css({ whiteSpace: "normal" }))}>{label}</span>
        {required ? (
          <span aria-hidden className={css({ fontSize: "13px", fontWeight: 500 })} style={{ color: ac.danger }}>
            *
          </span>
        ) : null}
        {optional ? <span className={fieldOptional}>{t("core.ui.optional")}</span> : null}
        {info ? <InfoTip text={info} /> : null}
      </span>
      {children}
      {hint ? <div className={fieldHint}>{hint}</div> : null}
    </label>
  );
}

/** The (!) hint beside a label: the tip shows on hover, and on keyboard focus
 *  or a tap (which focuses it). Anchored at its left so it never runs off a
 *  dialog's left edge; dark in both themes, like the toasts. */
export function InfoTip({ text }: { text: string }) {
  return (
    <span
      className={css({
        position: "relative",
        display: "inline-flex",
        "&:hover [role=tooltip], & button:focus + [role=tooltip]": { opacity: 1, transform: "none" },
      })}
    >
      <button
        type="button"
        aria-label={text}
        // A click must not reach the <label> around it and focus the field.
        onClick={(e) => e.preventDefault()}
        className={css({
          width: "18px",
          height: "18px",
          padding: 0,
          border: 0,
          borderRadius: "999px",
          display: "grid",
          placeItems: "center",
          background: "transparent",
          color: "var(--colors-admin-muted)",
          cursor: "help",
          _pointerHover: { color: "var(--colors-admin-text)" },
          _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "1px", color: "var(--colors-admin-text)" },
        })}
      >
        <Icon name="hint" size={14} strokeWidth={2} />
      </button>
      <span
        role="tooltip"
        aria-hidden
        className={css({
          position: "absolute",
          left: "-6px",
          bottom: "calc(100% + 6px)",
          zIndex: 5,
          width: "max-content",
          maxWidth: "260px",
          padding: "6px 9px",
          borderRadius: "6px",
          fontSize: "12px",
          fontWeight: 500,
          lineHeight: 1.4,
          whiteSpace: "normal",
          pointerEvents: "none",
          opacity: 0,
          transform: "translateY(2px)",
          transition: "opacity 120ms ease, transform 120ms ease",
          boxShadow: "0 6px 16px rgba(0,0,0,0.18)",
        })}
        style={{ background: ac.toast, color: ac.toastInk }}
      >
        {text}
      </span>
    </span>
  );
}

/** Marks its children as "inside a form": buttons in it take the form look
 *  (radius 6, 32px) instead of the page's pills. For a form that is not a
 *  Dialog / Drawer / FormCard (those mark themselves). */
export function FormArea({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div data-form className={className} style={style}>
      {children}
    </div>
  );
}

/** A form section: titled band, hairline, padded body. This is the Settings
 *  anatomy, extracted — it was copied by hand into Settings, Profile and the
 *  program forms, which is three chances for the padding to drift. */
export function FormCard({
  title,
  sub,
  actions,
  children,
  className,
  bodyClassName,
}: {
  title: ReactNode;
  sub?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <Surface className={className} style={{ overflow: "hidden" }} form>
      <CardHeader
        title={title}
        sub={sub}
        actions={actions}
        className={css({ borderBottom: "1px solid var(--colors-admin-row-line)", padding: "18px 24px 14px" })}
      />
      <div className={cx(css({ padding: "20px 24px 24px" }), bodyClassName)}>{children}</div>
    </Surface>
  );
}

/** Fields side by side. Collapses to one column on narrow viewports, because two
 *  inputs sharing 520px is where labels start wrapping. Static classes rather
 *  than an inline grid-template: an inline value would beat the media query. */
const FORM_GRID: Record<2 | 3, string> = {
  2: css({ display: "grid", gap: "16px", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", "@media (max-width: 560px)": { gridTemplateColumns: "1fr" } }),
  3: css({ display: "grid", gap: "16px", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", "@media (max-width: 760px)": { gridTemplateColumns: "1fr" } }),
};

export function FormGrid({ children, cols = 2 }: { children: ReactNode; cols?: 2 | 3 }) {
  return <div className={FORM_GRID[cols]}>{children}</div>;
}

export interface SaveMessage {
  kind: "ok" | "err";
  text: string;
}

/** The commit row under a form: one primary action and the result of the last
 *  attempt, in place. The message is `role="status"` so a save that succeeds
 *  without moving anything on screen is still announced. */
export function SaveBar({
  busy,
  onSave,
  message,
  label,
  busyLabel,
  children,
}: {
  busy: boolean;
  onSave: () => void;
  message?: SaveMessage | null;
  label?: string;
  busyLabel?: string;
  /** Extra controls that belong beside the primary action (e.g. Cancel). */
  children?: ReactNode;
}) {
  const t = useT();
  return (
    <div data-form className={css({ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" })}>
      <Button variant="primary" disabled={busy} onClick={onSave}>
        {busy ? (busyLabel ?? t("status.saving")) : (label ?? t("action.saveChanges"))}
      </Button>
      {children}
      {message ? (
        <span role="status" className={css({ fontSize: "12.5px" })} style={{ color: message.kind === "err" ? ac.danger : ac.good }}>
          {message.text}
        </span>
      ) : null}
    </div>
  );
}

/** A real checkbox, restyled — not a div pretending to be one. Keyboard,
 *  indeterminate and form semantics come free that way. */
export function Checkbox({
  checked,
  indeterminate = false,
  disabled = false,
  onChange,
  label,
  className,
}: {
  checked: boolean;
  indeterminate?: boolean;
  /** A box the user must not tick right now — WordPress refusing sticky while a
   *  password is set, say. Greyed and inert, but still announced, so the reason
   *  beside it has something to refer to. */
  disabled?: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name — visually hidden in table headers and rows. */
  label: string;
  className?: string;
}) {
  const marked = checked || indeterminate;
  return (
    <span className={cx(css({ display: "inline-flex", alignItems: "center", position: "relative", flex: "none" }), className)}>
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        disabled={disabled}
        ref={(el) => {
          if (el) el.indeterminate = indeterminate && !checked;
        }}
        onChange={(e) => onChange(e.currentTarget.checked)}
        className={cx(
          focusRing,
          css({
            appearance: "none",
            width: "18px",
            height: "18px",
            borderRadius: "5px",
            cursor: "pointer",
            margin: 0,
            border: 0,
            boxShadow: "inset 0 0 0 1.5px var(--colors-admin-muted)",
            background: "transparent",
            transition: "background-color 120ms ease, box-shadow 120ms ease",
            _checked: { background: "var(--colors-admin-accent)", boxShadow: "none" },
            _indeterminate: { background: "var(--colors-admin-accent)", boxShadow: "none" },
            _disabled: { opacity: 0.45, cursor: "not-allowed" },
          }),
        )}
      />
      {marked ? (
        <span
          className={css({ position: "absolute", left: 0, top: 0, width: "18px", height: "18px", display: "grid", placeItems: "center", pointerEvents: "none" })}
        >
          <Icon name={indeterminate && !checked ? "minus" : "check"} size={12} strokeWidth={3} style={{ color: ac.accentFg }} />
        </span>
      ) : null}
    </span>
  );
}

/** Segmented control (FB pill switch): a gray see-through track, pills
 *  inside it, the picked one under a white "thumb" with a small shadow (a
 *  raised gray in dark) that GLIDES between them (SegThumb.tsx, 2026-11-10).
 *  Used for the theme switch, period switches and tabs. */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  size = "md",
  ariaLabel,
  stretch = false,
  dense = false,
}: {
  value: T;
  /** `title`: a tooltip and aria-label, for a pill whose label is an icon
   *  or an abbreviation. */
  options: { value: T; label: ReactNode; title?: string }[];
  onChange: (v: T) => void;
  size?: ButtonSize;
  ariaLabel: string;
  /** Fill the container and split evenly, instead of sizing to the labels.
   *  For the sidebar foot, where the control should span the rail. */
  stretch?: boolean;
  /** Tighter pills (6px sides): the sidebar foot's language, which shares its
   *  row with the theme icons. */
  dense?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={cx(
        css({ position: "relative", padding: "4px", borderRadius: "999px", gap: "2px", maxWidth: "100%", overflowX: "auto" }),
        stretch ? css({ display: "flex", width: "100%" }) : css({ display: "inline-flex", flex: "none" }),
      )}
      style={{ background: ac.fill }}
    >
      <SegThumb active={value} />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={active}
            aria-label={o.title}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={cx(
              focusRing,
              segButton,
              size === "sm" ? css({ height: "28px", padding: "0 12px", fontSize: "13px" }) : css({ height: "32px", padding: "0 14px", fontSize: "14px" }),
              stretch ? css({ flex: "1", minWidth: 0 }) : undefined,
              dense ? css({ paddingInline: "6px", whiteSpace: "nowrap" }) : undefined,
            )}
            style={active ? segOnStyle : undefined}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** One pill inside a `Segmented` track; exported for screens that need a
 *  pill which is a link (the Articles / Categories / Tags switch). */
export const segButton = css({
  // Above the gliding thumb (SegThumb), which sits behind the pills.
  position: "relative",
  zIndex: 1,
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  gap: "6px",
  borderRadius: "999px",
  fontFamily: "inherit",
  fontWeight: 500,
  whiteSpace: "nowrap",
  cursor: "pointer",
  border: 0,
  background: "transparent",
  color: "var(--colors-admin-sub)",
  transition: "color token(durations.adminBase) ease",
  _pointerHover: { color: "var(--colors-admin-text)" },
});

/** The track that holds `segButton`s, for the same link case. Put a
 *  `<SegThumb />` first inside it: that is the white picked pill. */
export const segTrack = css({ position: "relative", display: "inline-flex", padding: "4px", gap: "2px", borderRadius: "999px", background: "var(--colors-admin-fill)", maxWidth: "100%", overflowX: "auto" });
/** Inline style for the picked pill's LABEL. The white pill itself is the
 *  track's `<SegThumb />`, which finds the item marked aria-pressed="true" or
 *  data-seg-on and glides to it. */
export const segOnStyle: CSSProperties = { color: ac.text };

/* ========================================================================== *
 * Data display
 * ========================================================================== */

// Chip geometry (FB `chip`): 22px, fully round, 12px medium, tabular figures.
const chipBase = css({
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  height: "22px",
  padding: "0 8px",
  borderRadius: "999px",
  fontSize: "12px",
  fontWeight: 500,
  lineHeight: 1,
  whiteSpace: "nowrap",
  flex: "none",
  fontVariantNumeric: "tabular-nums",
});

/** A removable chip: a picked value with its own × (the article editor's
 *  tags). 26px, the gray see-through fill, the name ellipsised. */
export function RemovableChip({ children, onRemove, removeLabel }: { children: ReactNode; onRemove: () => void; removeLabel: string }) {
  return (
    <span
      className={css({ height: "26px", padding: "0 3px 0 10px", display: "inline-flex", alignItems: "center", gap: "4px", borderRadius: "999px", fontSize: "12.5px", fontWeight: 500, maxWidth: "100%" })}
      style={{ background: ac.fill, color: ac.text }}
    >
      <span className={css({ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" })}>{children}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={removeLabel}
        title={removeLabel}
        className={cx(
          focusRing,
          css({
            width: "20px",
            height: "20px",
            flex: "none",
            display: "grid",
            placeItems: "center",
            padding: 0,
            border: 0,
            borderRadius: "999px",
            background: "transparent",
            color: "var(--colors-admin-muted)",
            cursor: "pointer",
            transition: "background-color token(durations.adminFast) ease, color token(durations.adminFast) ease",
            _pointerHover: { background: "var(--colors-admin-fill-hover)", color: "var(--colors-admin-text)" },
          }),
        )}
      >
        <Icon name="x" size={11} strokeWidth={2.5} />
      </button>
    </span>
  );
}

/** A status chip with a dot. Colour carries meaning, never decoration — the
 *  word is always there too. */
export function StatusPill({ status, label }: { status: Status; label?: string }) {
  const c = statusColors(status);
  return (
    <span className={chipBase} style={{ color: c.fg, background: c.bg }}>
      <span aria-hidden style={{ width: 6, height: 6, borderRadius: 999, background: "currentColor", flex: "none" }} />
      {label ?? status}
    </span>
  );
}

export type BadgeTone = "neutral" | "good" | "warn" | "danger" | "data";

const BADGE_TONES: Record<BadgeTone, { fg: string; bg: string }> = {
  neutral: { fg: ac.sub, bg: ac.fill },
  good: { fg: ac.good, bg: ac.goodTint },
  warn: { fg: ac.warn, bg: ac.warnTint },
  danger: { fg: ac.danger, bg: ac.dangerTint },
  data: { fg: ac.accentText, bg: ac.accentTint },
};

export function Badge({ children, tone = "neutral", icon }: { children: ReactNode; tone?: BadgeTone; icon?: IconName }) {
  const c = BADGE_TONES[tone];
  return (
    <span className={chipBase} style={{ color: c.fg, background: c.bg, gap: 4 }}>
      {icon ? <Icon name={icon} size={12} strokeWidth={2.2} /> : null}
      {children}
    </span>
  );
}

export type TileTone = "neutral" | "warn" | "good" | "accent" | "danger";

const TILE_TONES: Record<TileTone, { fg: string; bg: string }> = {
  neutral: { fg: ac.sub, bg: ac.fill },
  warn: { fg: ac.warn, bg: ac.warnTint },
  good: { fg: ac.good, bg: ac.goodTint },
  accent: { fg: ac.accentText, bg: ac.accentTint },
  danger: { fg: ac.danger, bg: ac.dangerTint },
};

/** A small rounded square holding an icon, tinted for what it stands for — the
 *  mark at the head of a card or a row (FB `iconTile`): 36px / radius 10, or
 *  30px / 9 for `sm`. Only where the icon carries meaning. */
export function IconTile({ icon, tone = "neutral", size = "md" }: { icon: IconName; tone?: TileTone; size?: "sm" | "md" | "lg" }) {
  const c = TILE_TONES[tone];
  // lg (2026-11-10): the dashboard's section-lead cards, as tall as their
  // 24px title + subtitle beside it.
  const px = size === "sm" ? 30 : size === "lg" ? 52 : 36;
  return (
    <span
      aria-hidden
      className={css({ display: "grid", placeItems: "center", flex: "none" })}
      style={{ width: px, height: px, borderRadius: size === "sm" ? 9 : size === "lg" ? 14 : 10, color: c.fg, background: c.bg }}
    >
      <Icon name={icon} size={size === "sm" ? 16 : size === "lg" ? 24 : 18} strokeWidth={2} />
    </span>
  );
}

/** The "✓ Saved" pill of an auto-saving form (house rule §9): bottom-centre,
 *  dark in both themes, shown for ~1.6s after each save. The screen owns the
 *  timer; this only draws it. Announced politely to screen readers. */
export function SavedPill({ visible, text }: { visible: boolean; text?: string }) {
  const t = useT();
  return (
    <div
      role="status"
      aria-live="polite"
      className={cx(toastBase, css({ height: "34px", padding: "0 14px", borderRadius: "999px", pointerEvents: "none", transition: "opacity token(durations.adminBase) ease" }))}
      style={{ background: ac.toast, color: ac.toastInk, opacity: visible ? 1 : 0 }}
    >
      {visible ? (
        <>
          <Icon name="check" size={14} strokeWidth={2.4} />
          {text ?? t("status.saved")}
        </>
      ) : null}
    </div>
  );
}

// Bottom-centre, dark in both themes, over everything (the modal tier is
// 1000050): the SavedPill and the Toast share it.
const toastBase = css({
  position: "fixed",
  left: "50%",
  bottom: "24px",
  zIndex: 1000060,
  display: "inline-flex",
  alignItems: "center",
  gap: "8px",
  fontSize: "13px",
  fontWeight: 500,
  transform: "translateX(-50%)",
  boxShadow: "var(--shadows-admin-md)",
});

/** A message that waits to be read — the article editor's blocking warning
 *  ("Add a title before publishing"). The SavedPill's dark look with room for
 *  a sentence, a leading icon and a × to dismiss. Shown while `children` is
 *  set; announced at once (`role="alert"`). For "✓ Saved" use `SavedPill`. */
export function Toast({ children, icon = "alert", onDismiss }: { children: ReactNode; icon?: IconName; onDismiss: () => void }) {
  const t = useT();
  return (
    <div
      role="alert"
      className={cx(
        toastBase,
        css({
          width: "max-content",
          maxWidth: "min(520px, calc(100vw - 32px))",
          minHeight: "40px",
          padding: "6px 6px 6px 14px",
          borderRadius: "20px",
          lineHeight: 1.45,
          _motionSafe: { animation: "adminPopIn 200ms token(easings.adminOut)" },
        }),
      )}
      style={{ background: ac.toast, color: ac.toastInk }}
    >
      <Icon name={icon} size={16} strokeWidth={2} style={{ flex: "none" }} />
      <span className={css({ flex: 1, minWidth: 0, padding: "4px 0" })}>{children}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={t("core.ui.dismiss")}
        title={t("core.ui.dismiss")}
        className={cx(
          focusRing,
          css({
            width: "28px",
            height: "28px",
            flex: "none",
            display: "grid",
            placeItems: "center",
            padding: 0,
            border: 0,
            borderRadius: "999px",
            background: "transparent",
            color: "inherit",
            cursor: "pointer",
            opacity: 0.75,
            transition: "background-color token(durations.adminFast) ease, opacity token(durations.adminFast) ease",
            _pointerHover: { background: "rgba(255,255,255,0.14)", opacity: 1 },
          }),
        )}
      >
        <Icon name="x" size={14} strokeWidth={2.2} />
      </button>
    </div>
  );
}

/** A heading over a group of cards or rows (a month, a day, a group of
 *  settings, a top-level category) — house rule §9: the title (15px
 *  semibold), its count (13px muted), and a hairline running on to the edge.
 *  Both slots take nodes, so a screen can make either one a button or link. */
export function GroupHeading({ title, count, className }: { title: ReactNode; count?: ReactNode; className?: string }) {
  return (
    <div className={cx(css({ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }), className)}>
      <span className={css({ fontSize: "15px", fontWeight: 600, letterSpacing: "-0.01em", "[lang=km] &": { letterSpacing: 0 }, whiteSpace: "nowrap", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" })}>
        {title}
      </span>
      {count !== undefined ? (
        <span className={css({ fontSize: "13px", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums", flex: "none" })} style={{ color: ac.muted }}>
          {count}
        </span>
      ) : null}
      <span aria-hidden className={css({ flex: 1, height: "1px", minWidth: "24px" })} style={{ background: ac.border }} />
    </div>
  );
}

/* ========================================================================== *
 * Panels — the admin's layout unit
 * ========================================================================== */

/** One surface, edge to edge, divided by rules rather than gutters.
 *
 *  This is the composition the whole tool uses: no page padding, no gaps
 *  between panels, no radius. Breathing room lives INSIDE, in each `Cell`.
 *  Originally private to DashboardScreen; promoted here so there is one
 *  implementation and changing gutters is a one-line change again. */
export const panelClass = css({ background: "var(--colors-admin-surface)", overflow: "hidden", minWidth: 0 });

export function Panel({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={cx(panelClass, className)} style={style}>
      {children}
    </div>
  );
}

/** A cell inside a `Panel`.
 *
 *  `right`/`bottom` draw the dividing rules, and you set them only where a
 *  neighbour actually sits — that is what stops a panel drawing a rule against
 *  its own outer edge, which is the thing that makes a gutterless grid look
 *  like a mistake rather than a decision.
 *
 *  `padded={false}` for cells that hold something which owns its own padding —
 *  a `Table`, a chart, a scrolling list. */
export function Cell({
  children,
  right = false,
  bottom = false,
  span,
  className,
  style,
  padded = true,
}: {
  children: ReactNode;
  right?: boolean;
  bottom?: boolean;
  span?: string;
  className?: string;
  style?: CSSProperties;
  padded?: boolean;
}) {
  return (
    <div
      className={className}
      style={{
        gridColumn: span,
        padding: padded ? "20px 24px" : undefined,
        borderRight: right ? `1px solid ${ac.rowLine}` : undefined,
        borderBottom: bottom ? `1px solid ${ac.rowLine}` : undefined,
        minWidth: 0,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/** Table shell. Hairline row rules, a quiet sentence-case header, 16px cell
 *  gutters with 24px at the card's two edges. Sits straight inside a
 *  `Surface`. */
export function Table({ children, className, tableClassName }: { children: ReactNode; className?: string; tableClassName?: string }) {
  return (
    <div className={cx(css({ width: "100%", overflowX: "auto" }), className)}>
      <table
        className={cx(
          css({
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "13.5px",
            "& th:first-child, & td:first-child": { paddingLeft: "24px" },
            "& th:last-child, & td:last-child": { paddingRight: "24px" },
          }),
          tableClassName,
        )}
      >
        {children}
      </table>
    </div>
  );
}

export function Th({
  children,
  width,
  align = "left",
  className,
}: {
  children?: ReactNode;
  width?: string;
  align?: "left" | "right" | "center";
  className?: string;
}) {
  return (
    <th
      className={cx(
        css({ fontSize: "13px", fontWeight: 500, height: "44px", padding: "0 16px", whiteSpace: "nowrap" }),
        className,
      )}
      // Sentence case, quiet ink, no fill — the approved design's header. The
      // first row's top rule is what separates it from the rows.
      style={{ width, textAlign: align, color: ac.muted }}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  align = "left",
  className,
  style,
  colSpan,
}: {
  children?: ReactNode;
  align?: "left" | "right" | "center";
  className?: string;
  style?: CSSProperties;
  colSpan?: number;
}) {
  return (
    <td
      colSpan={colSpan}
      // 16px horizontal like `Th`; `Table` widens the outer two to 24px.
      className={cx(css({ padding: "12px 16px", verticalAlign: "middle" }), className)}
      style={{ textAlign: align, borderTop: `1px solid ${ac.rowLine}`, ...style }}
    >
      {children}
    </td>
  );
}

const rowHover = css({
  transition: "background-color 120ms ease",
  _pointerHover: { background: "var(--colors-admin-fill)" },
});

export function Tr({
  children,
  selected = false,
  className,
  onMouseEnter,
  onMouseLeave,
  onFocus,
}: {
  children: ReactNode;
  selected?: boolean;
  className?: string;
  /** Row-level intent hooks — the Articles list resolves a row's permalink
   *  once it is rested on or reached by keyboard (see prefetchLink there). */
  onMouseEnter?: MouseEventHandler<HTMLTableRowElement>;
  onMouseLeave?: MouseEventHandler<HTMLTableRowElement>;
  onFocus?: FocusEventHandler<HTMLTableRowElement>;
}) {
  return (
    <tr
      className={cx(rowHover, className)}
      style={selected ? { background: ac.accentTint } : undefined}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onFocus={onFocus}
    >
      {children}
    </tr>
  );
}

/** Empty state — says what is missing and what to do, never just "No data". */
export function EmptyState({
  icon = "list",
  title,
  body,
  action,
}: {
  icon?: IconName;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className={css({ display: "grid", justifyItems: "center", gap: "10px", padding: "56px 24px 64px", textAlign: "center" })}>
      {/* A white tile on a soft gray disc — the approved design's empty mark. */}
      <span className={css({ width: "72px", height: "72px", borderRadius: "999px", display: "grid", placeItems: "center" })} style={{ background: ac.fill }}>
        <span
          className={css({ width: "44px", height: "44px", borderRadius: "12px", display: "grid", placeItems: "center" })}
          style={{ background: ac.surface, boxShadow: ac.shadowSm, color: ac.muted }}
        >
          <Icon name={icon} size={20} strokeWidth={2} />
        </span>
      </span>
      <div className={css({ fontSize: "15px", fontWeight: 600 })}>{title}</div>
      {body ? (
        <div className={css({ fontSize: "14px", maxWidth: "400px", lineHeight: 1.6 })} style={{ color: ac.sub }}>
          {body}
        </div>
      ) : null}
      {action ? <div className={css({ marginTop: "16px" })}>{action}</div> : null}
    </div>
  );
}

/** The band under a table: count on the left, pager on the right. */
export function TableFooter({ children }: { children: ReactNode }) {
  return (
    <div
      className={css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "12px 24px", fontSize: "13px", flexWrap: "wrap", fontVariantNumeric: "tabular-nums" })}
      style={{ borderTop: `1px solid ${ac.rowLine}`, color: ac.muted }}
    >
      {children}
    </div>
  );
}
