"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { css, cx } from "@/styled-system/css";
import { ac } from "./tokens";
import { IconButton } from "./ui";
import { useT } from "./i18n";
import { cornerDotsClass } from "./brand";

/* -------------------------------------------------------------------------- *
 * The edit dialog (2026-11-10, owner's ask: "dialog and popup in the center
 * instead" of the right-edge drawer). Same job and the same API as Drawer.tsx:
 * the program page is read-only, and its edits (program details, an episode,
 * a new episode) open in here.
 *
 *   - Centered over a dimmed page, up to `width` wide (default 880px), at
 *     most the window's height minus 48px; radius 20, the pop shadow, the
 *     popovers' scale-and-fade in. Full screen on a phone.
 *   - Wide enough for TWO columns, which the forms use (fields on the left,
 *     the picture on the right) instead of one long scroll.
 *   - Header (title, one line under it, ×), a scrolling body, a footer that
 *     stays put. Escape and a click on the dimmed page close it, unless
 *     `locked` (a write in flight) or `escapeDisabled` (a dialog or the media
 *     picker is open over it and owns Escape).
 *
 * Rendered in place like Drawer, on the same z rung (1000): ConfirmDialog and
 * the media picker (1000050) open above it.
 *
 * The look (owner's pick "D · Blend, no lines" + "Polished", 2026-11-12):
 * radius 14, NO line under the header and NO line or bar above the buttons,
 * the sign-in card's plum dots in the top-right corner, a 17px title with an
 * optional `badge` (the saved status) beside the line under it. On a phone
 * the footer's buttons STACK: the main action full width on top, then
 * Cancel, then a delete as words at the foot (Button's data-variant and
 * DeleteButton's data-delete order them).
 * -------------------------------------------------------------------------- */

export default function Dialog({
  title,
  sub,
  onClose,
  locked = false,
  escapeDisabled = false,
  width = 880,
  layer = "page",
  badge,
  footer,
  children,
}: {
  title: string;
  sub?: ReactNode;
  /** Beside the line under the title: the saved status (a StatusPill). */
  badge?: ReactNode;
  onClose: () => void;
  /** A write is in flight: × still shows but Escape / click-away do nothing. */
  locked?: boolean;
  escapeDisabled?: boolean;
  /** Max width in px on a large screen. */
  width?: number;
  /** "page" (1000) for a dialog over a screen; "top" (1000050, the modal
   *  tier) for one that must cover the article editor's sticky band or open
   *  over another dialog. */
  layer?: "page" | "top";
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

  // Focus the first field (or the dialog itself) as it opens, and keep the
  // page underneath from scrolling while it is open.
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
    <div
      className={css({
        position: "fixed",
        inset: 0,
        display: "grid",
        placeItems: "center",
        "@media (min-width: 640px)": { padding: "24px" },
      })}
      style={{ zIndex: layer === "top" ? 1000050 : 1000 }}
    >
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
          position: "relative",
          display: "flex",
          flexDirection: "column",
          width: "100%",
          height: "100%",
          outline: "none",
          animation: "adminPopIn 200ms token(easings.adminOut)",
          _motionReduce: { animation: "adminFadeIn token(durations.adminBase) ease" },
          overflow: "hidden",
          "@media (min-width: 640px)": { height: "auto", maxHeight: "calc(100dvh - 48px)", borderRadius: "14px" },
        })}
        style={{ maxWidth: width, background: ac.surface, boxShadow: ac.shadowMd }}
      >
        <span aria-hidden className={cx(cornerDotsClass, css({ top: 0, right: 0, width: "260px", height: "130px" }))} />
        <div className={css({ position: "relative", display: "flex", alignItems: "flex-start", gap: "12px", padding: "18px 16px 2px", "@media (min-width: 640px)": { padding: "20px 20px 2px" } })}>
          <div className={css({ flex: 1, minWidth: 0 })}>
            <h2 className={css({ margin: 0, fontSize: "17px", fontWeight: 600, letterSpacing: "-0.01em", "[lang=km] &": { letterSpacing: 0 }, lineHeight: 1.35 })}>{title}</h2>
            {sub || badge ? (
              <p className={css({ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", margin: "2px 0 0", fontSize: "13px", lineHeight: 1.5, overflowWrap: "anywhere" })} style={{ color: ac.muted }}>
                {sub ? <span className={css({ minWidth: 0, lineClamp: 2 })}>{sub}</span> : null}
                {badge}
              </p>
            ) : null}
          </div>
          <IconButton name="x" label={t("action.close")} size="sm" onClick={onClose} disabled={locked} />
        </div>

        <div className={css({ position: "relative", flex: 1, minHeight: 0, overflowY: "auto", padding: "14px 16px 18px", scrollbarWidth: "thin", "@media (min-width: 640px)": { padding: "14px 20px 18px" } })}>{children}</div>

        {footer ? <div className={footerClass}>{footer}</div> : null}
      </div>
    </div>
  );
}

/** The dialog's buttons: one row on a wide screen (delete at the left, the
 *  rest at the right, as the caller lays them out); STACKED on a phone, the
 *  main action full width on top, then Cancel / the secondary, then the
 *  delete as words at the foot (owner's pick "A · Stacked", 2026-11-12).
 *  Wrappers the caller groups buttons in step aside (display: contents), and
 *  empty spacers drop out. The footer sits outside the scrolling body, so on
 *  a phone it stays pinned while the form scrolls. */
const footerClass = css({
  position: "relative",
  display: "flex",
  alignItems: "center",
  gap: "8px",
  flexWrap: "wrap",
  padding: "2px 20px 18px",
  "@media (max-width: 639px)": {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "8px",
    padding: "12px 16px calc(16px + env(safe-area-inset-bottom, 0px))",
    "& > div, & > span:not([role])": { display: "contents" },
    "& button[data-variant], & a[data-variant]": { width: "100%", height: "40px", fontSize: "14px", margin: 0 },
    "& [data-variant=primary]": { order: -3 },
    "& [data-variant=secondary], & [data-variant=ghost]": { order: -2 },
    "& [data-variant=ghost]": { boxShadow: "inset 0 0 0 1px var(--colors-admin-border-strong)", color: "var(--colors-admin-text)" },
    "& [data-delete]": { order: 0, justifySelf: "center", margin: 0, boxShadow: "none" },
    "& [role=status], & [role=alert]": { order: -4, textAlign: "center" },
  },
});
