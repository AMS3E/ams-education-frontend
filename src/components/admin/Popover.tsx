"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { css, cx } from "@/styled-system/css";
import { ac, textPx } from "./tokens";
import { ADMIN_FONT_STACK, adminFont } from "./font";

// The one popover shell: the Articles filter menus (Category, Author, Date) and
// the dashboard's custom range all open through this, so they share placement,
// look and close rules.
//
// A PORTAL into <body> at a fixed position measured from the trigger, for the
// reason Dropdown's menu is one: cards are `overflow: hidden`, and anything
// drawn OVER a card cannot be laid out INSIDE it. Same z-index rung as a
// Dropdown menu (above modals and Gutenberg's popovers, below the media dialog
// and the editor toast), same close-on-scroll (a fixed box cannot follow the
// page), same re-declared admin font (the portal renders outside the shell
// that declares it). Look: the FB tool's `pop` — white, radius 16, the pop
// shadow, a 160ms scale-and-fade in (fade only under reduced motion).

const GAP = 8; // popover ↔ trigger
const EDGE = 12; // popover ↔ viewport edge

interface Box {
  top?: number;
  bottom?: number;
  left: number;
  width: number;
  maxHeight: number;
}

/** Below the trigger, sliding left to stay on screen; above it when there is
 *  clearly more room there. */
function place(r: DOMRect, width: number, minBelow: number): Box {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = Math.min(width, vw - 2 * EDGE);
  const left = Math.max(EDGE, Math.min(r.left, vw - EDGE - w));
  const below = vh - r.bottom - GAP - EDGE;
  const above = r.top - GAP - EDGE;
  const up = below < minBelow && above > below;
  return { ...(up ? { bottom: vh - r.top + GAP } : { top: r.bottom + GAP }), left, width: w, maxHeight: up ? above : below };
}

export function Popover({
  anchor,
  width,
  onClose,
  ariaLabel,
  children,
  minBelow = 260,
  className,
}: {
  /** The trigger's rect, measured on the click that opened it. */
  anchor: DOMRect;
  width: number;
  onClose: () => void;
  ariaLabel: string;
  children: ReactNode;
  /** Less room than this under the trigger and the popover flips above. */
  minBelow?: number;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const bail = (e: Event) => {
      if (e.type === "scroll" && ref.current?.contains(e.target as Node)) return;
      onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("scroll", bail, true);
    window.addEventListener("resize", bail);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("scroll", bail, true);
      window.removeEventListener("resize", bail);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  if (typeof document === "undefined") return null;
  const box = place(anchor, width, minBelow);

  return createPortal(
    <>
      <div onClick={onClose} className={css({ position: "fixed", inset: 0, zIndex: 1000010 })} />
      <div
        ref={ref}
        role="dialog"
        aria-label={ariaLabel}
        data-form
        className={cx(
          adminFont.variable,
          css({
            position: "fixed",
            zIndex: 1000011,
            borderRadius: "12px",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            animation: "adminPopIn 160ms token(easings.adminOut)",
            _motionReduce: { animation: "adminFadeIn 160ms ease" },
          }),
          className,
        )}
        style={{
          fontFamily: ADMIN_FONT_STACK,
          top: box.top,
          bottom: box.bottom,
          left: box.left,
          width: box.width,
          maxHeight: Math.max(200, box.maxHeight),
          transformOrigin: box.top !== undefined ? "top left" : "bottom left",
          background: ac.surface,
          boxShadow: ac.shadowMd,
          color: ac.text,
          fontSize: textPx(14),
          lineHeight: 1.5,
        }}
      >
        {children}
      </div>
    </>,
    document.body,
  );
}

/** A row inside a popover's list (FB `opt`): 36px, radius 10, gray on hover,
 *  medium weight and a check when picked. */
export const optionClass = css({
  display: "flex",
  alignItems: "center",
  gap: "10px",
  width: "100%",
  minHeight: "34px",
  padding: "6px 10px",
  borderRadius: "6px",
  border: 0,
  background: "transparent",
  fontFamily: "inherit",
  fontSize: "14px",
  textAlign: "left",
  color: "var(--colors-admin-text)",
  cursor: "pointer",
  transition: "background-color 120ms ease",
  _pointerHover: { background: "var(--colors-admin-fill)" },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-2px" },
});

/** The popover's look for a menu that must stay IN FLOW under its field
 *  instead of portalling (the editor's tag suggestions, which live inside a
 *  scrolling sidebar): the same card, radius and pop shadow. Position it
 *  yourself (absolute, under the field). */
export const popPanelClass = css({
  borderRadius: "12px",
  overflow: "hidden",
  padding: "6px",
  background: "var(--colors-admin-surface)",
  boxShadow: "var(--shadows-admin-md)",
  color: "var(--colors-admin-text)",
  animation: "adminPopIn 160ms token(easings.adminOut)",
  _motionReduce: { animation: "adminFadeIn 160ms ease" },
});

/** The small grey heading over a popover list ("Date"). */
export const popHeadClass = css({ padding: "8px 10px 6px", fontSize: "12px", fontWeight: 500, color: "var(--colors-admin-muted)" });

/** The bar along a popover's foot: a note on the left, buttons on the right. */
export const popFootClass = css({
  display: "flex",
  alignItems: "center",
  gap: "6px",
  padding: "8px 8px 8px 14px",
  borderTop: "1px solid var(--colors-admin-row-line)",
  flex: "none",
});

/** The search box at the top of a popover list (FB `msearch`): a gray fill,
 *  not a white field — it sits inside a white card. */
export const popSearchClass = css({
  width: "100%",
  height: "34px",
  padding: "0 10px 0 32px",
  border: 0,
  borderRadius: "10px",
  background: "var(--colors-admin-fill)",
  color: "var(--colors-admin-text)",
  fontFamily: "inherit",
  fontSize: "14px",
  _placeholder: { color: "var(--colors-admin-faint)" },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "0" },
  "@media (pointer: coarse)": { fontSize: "16px" },
});
