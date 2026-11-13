"use client";

import type { ReactNode } from "react";
import { css } from "@/styled-system/css";
import { ac } from "../tokens";
import { Icon } from "../icons";
import { useT } from "../i18n";

// The body of the publish / schedule question (owner's pick "C", 2026-11-13):
// the article as it will be shared (featured image, title, categories, slug),
// then a red Note for what is missing. The Note is a reminder, not a block:
// an article published without a featured image shares with no picture on
// Facebook and Telegram, and the caches there keep it that way, so the writer
// gets one last look, but Publish still works.

export default function PublishReview({
  title,
  hasImage,
  thumb,
  categories,
  slug,
  children,
}: {
  title: string;
  /** A featured image is set (an id), whether or not a preview URL is known. */
  hasImage: boolean;
  /** The featured image's preview URL; may be "" even when one is set. */
  thumb: string;
  /** Names of the checked categories that have no checked child. */
  categories: string[];
  slug: string;
  /** Extra line under the card (the schedule's date). */
  children?: ReactNode;
}) {
  const t = useT();
  const missing = [
    ...(title ? [] : [t("articles.confirm.noTitle")]),
    ...(hasImage ? [] : [t("articles.confirm.noImage")]),
    ...(categories.length ? [] : [t("articles.confirm.noCategory")]),
  ];

  return (
    <div className={css({ display: "grid", gap: "12px" })}>
      <div className={css({ display: "flex", gap: "12px", alignItems: "center", padding: "10px", borderRadius: "12px" })} style={{ background: ac.surfaceSunken }}>
        {hasImage && thumb ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin-only preview; next/image would need remotePatterns for the S3 host
          <img src={thumb} alt="" className={css({ flex: "none", width: "88px", height: "62px", borderRadius: "8px", objectFit: "cover", display: "block" })} />
        ) : (
          <span
            aria-hidden
            className={css({ flex: "none", width: "88px", height: "62px", borderRadius: "8px", display: "grid", placeItems: "center", borderWidth: "1.5px" })}
            // Dashed = nothing set; solid = set, preview not loaded.
            style={{ borderColor: ac.borderStrong, borderStyle: hasImage ? "solid" : "dashed", color: ac.muted }}
          >
            <Icon name="media" size={22} strokeWidth={2} />
          </span>
        )}
        <span className={css({ minWidth: 0, display: "grid", gap: "6px" })}>
          <b className={css({ fontSize: "15px", fontWeight: 600, lineHeight: 1.4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" })} style={{ color: ac.text }}>
            {title || t("articles.seo.untitled")}
          </b>
          {categories.length ? (
            <span className={css({ display: "flex", gap: "6px", flexWrap: "wrap" })}>
              {categories.map((name) => (
                <span key={name} className={css({ fontSize: "12px", fontWeight: 600, lineHeight: 1.6, padding: "1px 9px", borderRadius: "999px" })} style={{ background: ac.accentTint, color: ac.accentText }}>
                  {name}
                </span>
              ))}
            </span>
          ) : null}
          <span className={css({ display: "flex", alignItems: "center", gap: "6px", fontSize: "12.5px", minWidth: 0 })} style={{ color: ac.muted }}>
            <Icon name="link" size={14} strokeWidth={2} />
            <span className={css({ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" })}>/{slug}</span>
          </span>
        </span>
      </div>

      {missing.length ? (
        <div role="note" style={{ color: ac.danger }}>
          <div className={css({ display: "flex", alignItems: "center", gap: "7px", fontSize: "14px", fontWeight: 700 })}>
            <Icon name="alertCircle" size={18} strokeWidth={2} />
            {t("articles.confirm.note")}
          </div>
          <ul className={css({ margin: "4px 0 0", paddingLeft: "47px", display: "grid", gap: "2px", fontSize: "13.5px", lineHeight: 1.6, listStyle: "disc" })}>
            {missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {children ? <div>{children}</div> : null}
    </div>
  );
}
