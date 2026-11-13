"use client";

import { useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { css, cx } from "@/styled-system/css";
import { ADMIN_FONT_STACK, adminFont } from "../font";

// The FB tool's slim-sidebar tooltip, without Base UI (the e-menu port's version).
const tip = css({
  position: "fixed",
  zIndex: 46,
  padding: "6px 10px",
  borderRadius: "8px",
  background: "var(--colors-admin-toast)",
  color: "var(--colors-admin-toast-ink)",
  fontSize: "13px",
  fontWeight: 500,
  whiteSpace: "nowrap",
  boxShadow: "var(--shadows-admin-md)",
  pointerEvents: "none",
  transform: "translateY(-50%)",
  animation: "adminFadeIn 150ms ease",
});

/** How long the pointer rests before the name shows, so sweeping past the icons stays quiet. */
const DELAY = 200;

/**
 * In the slim sidebar an icon has no words beside it: its name shows to the
 * right on hover (real mouse) or keyboard focus. Drawn in a portal over the
 * page, because the island clips whatever sticks out of it.
 */
export function SlimTip({ label, on, children }: { label: string; on: boolean; children: ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);

  const show = (delay: number) => {
    if (!on) return;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      // The wrapper has no box of its own (display: contents): measure what it wraps.
      const r = ref.current?.firstElementChild?.getBoundingClientRect();
      if (r) setAt({ x: r.right + 14, y: r.top + r.height / 2 });
    }, delay);
  };
  const hide = () => {
    window.clearTimeout(timer.current);
    setAt(null);
  };

  return (
    <span
      ref={ref}
      className={css({ display: "contents" })}
      onPointerEnter={(e) => e.pointerType === "mouse" && show(DELAY)}
      onPointerLeave={hide}
      onFocus={(e) => e.target.matches(":focus-visible") && show(0)}
      onBlur={hide}
      onClick={hide}
    >
      {children}
      {on && at
        ? createPortal(
            <span role="tooltip" className={cx(adminFont.variable, tip)} style={{ left: at.x, top: at.y, fontFamily: ADMIN_FONT_STACK }}>
              {label}
            </span>,
            document.body,
          )
        : null}
    </span>
  );
}
