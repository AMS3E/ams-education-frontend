"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { css, cx } from "@/styled-system/css";
import { ac } from "./tokens";
import { Button } from "./ui";
import type { IconName } from "./icons";
import { useT } from "./i18n";
import { cornerDotsClass } from "./brand";

// The admin's confirm step for destructive actions — the replacement for
// window.confirm/alert, which don't belong in this UI and can't do the two
// things these flows actually need: STAY OPEN while the write runs (WordPress
// takes seconds, sometimes a minute) and report a failure in place instead of
// in a second native popup.
//
// Cancel takes focus on open, never the destructive button: a stray Enter
// should never be the thing that deletes something.

export default function ConfirmDialog({
  title,
  children,
  confirmLabel,
  busyLabel,
  tone = "danger",
  size = "md",
  confirmIcon,
  busy = false,
  error = null,
  onConfirm,
  onCancel,
}: {
  title: string;
  /** The explanation — say what happens and whether it's reversible. Omit
   *  for a bare question where the title says it all ("Ready to publish?"). */
  children?: ReactNode;
  confirmLabel: string;
  busyLabel?: string;
  /** "danger" paints the confirm button in the error red, kept distinct from
   *  the AMS brand accent so destructive never looks like primary. */
  tone?: "danger" | "default";
  /** "lg" = the publish review (owner's pick "C", 2026-11-13): wider, a
   *  bolder question, taller buttons, room for the article card. */
  size?: "md" | "lg";
  /** An icon on the confirm button (the publish review's send arrow). */
  confirmIcon?: IconName;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const t = useT();
  const lg = size === "lg";

  // Escape closes — but not mid-write, when the action is already in flight.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  useEffect(() => {
    cancelRef.current?.focus();
  }, []);

  return (
    <div
      // The modal tier every overlay here shares (MediaPicker, the editor's
      // categories dialog): above the article editor's sticky toolbar band
      // (1000001, which itself must beat Gutenberg's popovers at 1000000) and
      // below the toast (1000060).
      className={css({ position: "fixed", inset: 0, zIndex: 1000050, display: "flex", alignItems: "center", justifyContent: "center", padding: "24px", animation: "adminFadeIn token(durations.adminBase) ease" })}
      style={{ background: ac.overlay }}
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      {/* The house dialog (design system §9, "D" + "Polished" 2026-11-12):
          radius 14, the pop shadow, no lines, the plum corner dots, grows in
          from 96%. Narrower than a form dialog: a question and two buttons.
          Deletes do NOT come here any more: they use the two-step
          DeleteButton. This is for other "are you sure" moments (publish,
          take a live page down, create a collection). */}
      <div
        role="alertdialog"
        aria-modal="true"
        data-form
        aria-label={title}
        data-size={size}
        onClick={(e) => e.stopPropagation()}
        className={css({
          position: "relative",
          overflow: "hidden",
          width: "min(460px, 100%)",
          borderRadius: "14px",
          padding: "20px 20px 18px",
          "&[data-size=lg]": { width: "min(500px, 100%)", padding: "22px 22px 20px" },
          animation: "adminPopIn 200ms token(easings.adminOut)",
          _motionReduce: { animation: "adminFadeIn token(durations.adminBase) ease" },
        })}
        style={{ background: ac.surface, boxShadow: ac.shadowMd, color: ac.text }}
      >
        <span aria-hidden className={cx(cornerDotsClass, css({ top: 0, right: 0, width: "200px", height: "110px" }))} />
        <h2
          className={css({
            position: "relative",
            margin: 0,
            fontSize: "17px",
            fontWeight: 600,
            letterSpacing: "-0.01em",
            "[lang=km] &": { letterSpacing: 0 },
            lineHeight: 1.3,
            "[data-size=lg] > &": { fontSize: "18px", fontWeight: 700, lineHeight: 1.45, textWrap: "balance" },
            "[lang=km] [data-size=lg] > &": { lineHeight: 1.65 },
          })}
        >
          {title}
        </h2>
        {children ? (
          <div className={css({ position: "relative", fontSize: "14px", lineHeight: 1.6, marginTop: "8px", "[data-size=lg] > &": { marginTop: "14px" } })} style={{ color: ac.sub }}>
            {children}
          </div>
        ) : null}

        {error ? (
          <p role="alert" className={css({ fontSize: "13px", lineHeight: 1.55, margin: "14px 0 0", padding: "10px 12px", borderRadius: "8px" })} style={{ color: ac.danger, background: ac.dangerTint }}>
            {error}
          </p>
        ) : null}

        <div className={css({ position: "relative", display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "20px", flexWrap: "wrap" })}>
          <Button ref={cancelRef} variant="ghost" size={lg ? "lg" : "md"} onClick={onCancel} disabled={busy}>
            {t("action.cancel")}
          </Button>
          <Button variant={tone === "danger" ? "danger" : "primary"} size={lg ? "lg" : "md"} icon={confirmIcon} onClick={onConfirm} disabled={busy} busy={busy}>
            {busy ? (busyLabel ?? t("core.working")) : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
