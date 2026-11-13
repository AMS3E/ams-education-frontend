"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { css, cx } from "@/styled-system/css";
import { ADMIN_FONT_STACK, adminFont } from "./font";
import { PictureButton } from "./ui";
import { useI18n } from "./i18n";

/**
 * THE full-screen picture viewer (shared since 2026-11-12; Media and the
 * episode form each had their own). The ORIGINAL file on a dark ground, as
 * large as the screen allows, never upscaled past its own size, an optional
 * caption under it. Closes on ×, Escape, or a click on the dark ground.
 *
 * A portal into <body>: a dialog panel animates a transform (which would trap
 * `fixed`) and the media side panel is a clipped card. On the modal tier
 * (1000050), so it opens over a Dialog too. The page's scroll is locked, focus
 * sits on × and returns to where it was. Fades in; the picture grows from 96%
 * unless the reader asks for less motion. `fallback` is shown if `src` fails
 * (a full-size file that is gone: the thumbnail still loads).
 */
export default function Lightbox({
  src,
  fallback,
  alt = "",
  caption,
  onClose,
}: {
  src: string;
  fallback?: string;
  alt?: string;
  caption?: string;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [current, setCurrent] = useState(src);
  const { t, locale } = useI18n();

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      // Focus stays on the one control there is.
      if (e.key === "Tab") {
        e.preventDefault();
        closeRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, [onClose]);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={caption ? t("core.lightbox.captionFull", { caption }) : t("core.lightbox.pictureFull")}
      // A portal, outside the admin root's lang: restate it for [lang=km] styles.
      lang={locale}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      // Outside the admin shell, where --font-admin is declared: re-declare
      // it, or the caption falls to the site's Khmer face.
      style={{ fontFamily: ADMIN_FONT_STACK }}
      className={cx(
        adminFont.variable,
        css({
          position: "fixed",
          inset: 0,
          zIndex: 1000050,
          display: "grid",
          gridTemplateRows: "minmax(0, 1fr) auto",
          placeItems: "center",
          padding: "56px 16px 16px",
          background: "rgba(9, 9, 11, 0.92)",
          animation: "adminFadeIn 160ms ease",
          "@media (min-width: 640px)": { padding: "56px 24px 16px" },
        }),
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- admin viewer; next/image needs remotePatterns for the S3 host */}
      <img
        src={current}
        alt={alt}
        onMouseDown={(e) => e.stopPropagation()}
        onError={() => {
          if (fallback && current !== fallback) setCurrent(fallback);
        }}
        className={css({
          maxWidth: "100%",
          maxHeight: "100%",
          objectFit: "contain",
          borderRadius: "8px",
          boxShadow: "0 12px 40px rgba(0,0,0,0.5)",
          _motionSafe: { animation: "adminPopIn 200ms token(easings.adminOut)" },
        })}
      />
      {caption ? (
        <div className={css({ marginTop: "12px", maxWidth: "100%", fontSize: "13px", textAlign: "center", color: "rgba(255,255,255,0.75)", overflowWrap: "anywhere" })}>
          {caption}
        </div>
      ) : (
        <span />
      )}
      <PictureButton
        ref={closeRef}
        name="x"
        label={t("core.lightbox.close")}
        tone="glass"
        size="lg"
        onClick={onClose}
        className={css({ position: "absolute", top: "12px", right: "12px" })}
      />
    </div>,
    document.body,
  );
}
