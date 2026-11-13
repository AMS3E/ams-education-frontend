"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { css, cx } from "@/styled-system/css";
import { ac } from "./tokens";
import { IconButton } from "./ui";
import { useT } from "./i18n";
import { cornerDotsClass } from "./brand";

/* -------------------------------------------------------------------------- *
 * The edit drawer (2026-11-05, the program page): a white card that slides in
 * from the right edge over a dimmed page, for editing something the page shows
 * READ-ONLY. The program page reads like a streaming title page; every edit
 * (the program's details, an episode, a new episode) happens in here.
 *
 *   - 460px wide, 12px off the window's top / right / bottom, radius 16, the
 *     pop shadow; full screen on a phone.
 *   - Header (title, one line under it, ×), a scrolling body, a footer that
 *     stays put (the Save button lives there).
 *   - Escape and a click on the dimmed page close it — unless `locked` (a
 *     write in flight) or `escapeDisabled` (a dialog or the media picker is
 *     open over it and owns Escape).
 *
 * Rendered in place, not portalled: the admin font is declared on the shell,
 * and nothing between the shell and here has a transform, so `fixed` is
 * measured against the window. Z-index 1000 (the ladder's "drawers" rung):
 * ConfirmDialog and the media picker (1000050) open above it.
 * -------------------------------------------------------------------------- */

export default function Drawer({
  title,
  sub,
  onClose,
  locked = false,
  escapeDisabled = false,
  footer,
  children,
}: {
  title: string;
  sub?: ReactNode;
  onClose: () => void;
  /** A write is in flight: × still shows but Escape / click-away do nothing. */
  locked?: boolean;
  escapeDisabled?: boolean;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const t = useT();

  useEffect(() => {
    if (locked || escapeDisabled) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [locked, escapeDisabled, onClose]);

  // Focus the first field (or the panel itself) as the drawer opens, and keep
  // the page underneath from scrolling while it is open.
  useEffect(() => {
    const panel = panelRef.current;
    const first = panel?.querySelector<HTMLElement>("input, textarea, select");
    (first ?? panel)?.focus({ preventScroll: true });
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div className={css({ position: "fixed", inset: 0, zIndex: 1000 })}>
      <div
        aria-hidden
        onClick={() => {
          if (!locked) onClose();
        }}
        className={css({ position: "absolute", inset: 0, animation: "adminFadeIn token(durations.adminBase) ease" })}
        style={{ background: ac.overlay }}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        data-form
        className={css({
          position: "absolute",
          top: 0,
          right: 0,
          bottom: 0,
          width: "100%",
          display: "flex",
          flexDirection: "column",
          outline: "none",
          animation: "adminSlideIn token(durations.adminPanel) token(easings.adminDrawer)",
          _motionReduce: { animation: "adminFadeIn token(durations.adminBase) ease" },
          overflow: "hidden",
          "@media (min-width: 640px)": { top: "12px", right: "12px", bottom: "12px", width: "460px", borderRadius: "14px" },
        })}
        style={{ background: ac.surface, boxShadow: ac.shadowMd }}
      >
        {/* The dialog look (2026-11-12): no lines, the plum corner dots. */}
        <span aria-hidden className={cx(cornerDotsClass, css({ top: 0, right: 0, width: "220px", height: "120px" }))} />
        <div className={css({ position: "relative", display: "flex", alignItems: "flex-start", gap: "12px", padding: "20px 20px 2px" })}>
          <div className={css({ flex: 1, minWidth: 0 })}>
            <h2 className={css({ margin: 0, fontSize: "17px", fontWeight: 600, letterSpacing: "-0.01em", "[lang=km] &": { letterSpacing: 0 } })}>{title}</h2>
            {sub ? (
              <p className={css({ margin: "2px 0 0", fontSize: "13px", lineHeight: 1.5, overflowWrap: "anywhere" })} style={{ color: ac.muted }}>
                {sub}
              </p>
            ) : null}
          </div>
          <IconButton name="x" label={t("action.close")} size="sm" onClick={onClose} disabled={locked} />
        </div>

        <div className={css({ position: "relative", flex: 1, minHeight: 0, overflowY: "auto", padding: "14px 20px 18px", scrollbarWidth: "thin" })}>{children}</div>

        {footer ? <div className={css({ position: "relative", display: "flex", alignItems: "center", gap: "8px", padding: "2px 20px 18px" })}>{footer}</div> : null}
      </div>
    </div>
  );
}
