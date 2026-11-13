"use client";

import { useEffect, useState } from "react";
import { css } from "@/styled-system/css";
import { ac } from "./tokens";
import { Icon } from "./icons";
import { useT } from "./i18n";
import type { Translate } from "@/lib/i18n";

/** "just now" / "12m ago" / "3h ago" / "2d ago" from the BFF's fetchedAt
 *  (when WordPress was actually asked — dataUpdatedAt alone would read "just
 *  now" on a warm server hit). */
function agoLabel(fetchedAt: number, now: number, t: Translate): string {
  const mins = Math.floor((now - fetchedAt) / 60_000);
  if (mins < 1) return t("core.refresh.justNow");
  if (mins < 60) return t("core.refresh.minutesAgo", { n: mins });
  if (mins < 24 * 60) return t("core.refresh.hoursAgo", { n: Math.floor(mins / 60) });
  return t("core.refresh.daysAgo", { n: Math.floor(mins / 1440) });
}

/** Every wording the label can take at its widest. They are all drawn,
 *  invisibly, in the same grid cell as the real label, so the pill is always
 *  as wide as the longest of them and never changes width (owner, 2026-11-11:
 *  "make sure to not cause layout shift"). Measured by the browser in the real
 *  font, not guessed in px. */
function sizers(t: Translate): string[] {
  const refresh = t("action.refresh");
  return [`${refresh} · ${t("core.refresh.justNow")}`, `${refresh} · ${t("core.refresh.minutesAgo", { n: 59 })}`, t("core.refresh.refreshing")];
}

/**
 * The per-page refresh control every converted admin screen shows: the
 * user-facing escape hatch from the 30min caches (pair with useScreenRefresh
 * in @/lib/admin/queries).
 *
 * ONE LINE since 2026-11-11 (owner's pick "A"): a white pill reading
 * "↻ Refresh · 2m ago", the time in gray, "↻ Refreshing…" with the icon
 * spinning while it runs. 2026-11-10 to 11-11 it was stacked: the pill, then
 * an "Updated 1m ago" line under it. The pill's width is fixed by SIZERS, so
 * neither the first load, the minute tick nor a refresh moves anything beside
 * it.
 */
export default function RefreshButton({
  fetchedAt,
  refreshing,
  onRefresh,
}: {
  /** When the shown data was pulled from WordPress; absent until loaded. */
  fetchedAt: number | undefined;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  // Minute tick so the label advances while the tab sits open.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const t = useT();
  const ago = fetchedAt ? agoLabel(fetchedAt, now, t) : null;

  return (
    <button
      type="button"
      onClick={onRefresh}
      disabled={refreshing}
      aria-label={t("core.refresh.aria")}
      className={css({
        display: "inline-flex",
        alignItems: "center",
        gap: "7px",
        // A page-header button, outside any form: the white pill (2026-11-12,
        // owner: pills outside forms, the radius-6 look inside them).
        height: "36px",
        padding: "0 15px 0 12px",
        flex: "none",
        borderRadius: "999px",
        border: 0,
        fontFamily: "inherit",
        fontSize: "14px",
        fontWeight: 600,
        whiteSpace: "nowrap",
        background: "var(--colors-admin-surface)",
        color: "var(--colors-admin-text)",
        boxShadow: "var(--shadows-admin-sm)",
        transition: "box-shadow token(durations.adminFast) ease, transform token(durations.adminPress) token(easings.adminOut)",
        _motionSafe: { "&:not(:disabled):active": { transform: "scale(0.97)" } },
        _pointerHover: { boxShadow: "var(--shadows-admin-card-hover)" },
        _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
      })}
      style={{ cursor: refreshing ? "default" : "pointer" }}
    >
      {/* Fast on purpose (600ms): a quick spinner makes the wait feel
          shorter. Stops for readers who ask for less motion. */}
      <span
        className={css({ display: "flex", "@media (prefers-reduced-motion: reduce)": { animation: "none !important" } })}
        style={{ color: ac.sub, animation: refreshing ? "adminSpin 600ms linear infinite" : undefined }}
      >
        <Icon name="refresh" size={16} strokeWidth={2.1} />
      </span>
      {/* The label and its invisible sizers share one grid cell: the cell is
          as wide as the widest sizer, the label sits at its left. */}
      <span className={css({ display: "grid", fontVariantNumeric: "tabular-nums" })}>
        {sizers(t).map((s) => (
          <span key={s} aria-hidden className={css({ gridArea: "1 / 1", visibility: "hidden" })}>
            {s}
          </span>
        ))}
        <span className={css({ gridArea: "1 / 1" })}>
          {refreshing ? (
            t("core.refresh.refreshing")
          ) : (
            <>
              {t("action.refresh")}
              {ago ? (
                <span className={css({ fontWeight: 500 })} style={{ color: ac.muted }}>
                  {" · "}
                  {ago}
                </span>
              ) : null}
            </>
          )}
        </span>
      </span>
      {/* The button's aria-label replaces its text for screen readers, so the
          status is announced from here instead. */}
      <span aria-live="polite" className={css({ srOnly: true })}>
        {refreshing ? t("core.refresh.updating") : ago ? t("core.refresh.updated", { ago }) : ""}
      </span>
    </button>
  );
}
