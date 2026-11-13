"use client";

import { useEffect, useRef, useState } from "react";
import { css, cx } from "@/styled-system/css";
import { ac } from "./tokens";
import { buttonClass, fieldClass, segButton, segOnStyle } from "./ui";
import { Icon } from "./icons";
import { Popover } from "./Popover";
import { useI18n, useT } from "./i18n";
import { DASH_DATE_RE, type DateRange } from "@/lib/admin/constants";
import { kmDayNum, kmMonth, kmYear } from "@/lib/i18n/km-date";

// The custom date-range picker, shared by the dashboard's chart window and the
// Articles list's Date filter. Two native date inputs, Cancel, Done, in the
// shared Popover (2026-11-05 restyle). Only SHAPE is validated here
// (two real-looking dates, from <= to); the screen that owns the panel decides
// whether a window is acceptable (the dashboard takes any window ending today
// at the latest, back to the first recorded view, fast-api 1.12.0; the
// Articles list takes any window, scheduled posts included).

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2026-07-18" -> "18 Jul" — the compact form range labels use. `intl`
 *  (useI18n().intl, optional): a Khmer reader ("km-KH") gets Khmer month
 *  names ("18 កក្កដា"); English keeps the fixed three-letter months (ICU's
 *  en-GB would write "Sept"). */
export function fmtDay(ymd: string, intl?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  // Khmer by hand ("ទី18 ខែកក្កដា"), never the browser's Intl (km-date.ts).
  if (intl && !intl.startsWith("en")) return `${kmDayNum(m[3])} ${kmMonth(Number(m[2]))}`;
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]}`;
}

/** "2026", or "ឆ្នាំ2026" for a Khmer reader. */
const yr = (y: string, intl?: string) => (intl && !intl.startsWith("en") ? kmYear(y) : y);

/** A window as a label: "1 Aug – 8 Sep" while it sits in the current year,
 *  the year spelled out once it leaves — "1 Aug – 8 Sep 2025",
 *  "20 Dec 2025 – 8 Jan 2026". */
export function fmtRange(r: DateRange, intl?: string): string {
  const year = (s: string) => s.slice(0, 4);
  const thisYear = String(new Date().getFullYear());
  if (year(r.from) === year(r.to)) {
    const tail = year(r.to) === thisYear ? "" : ` ${yr(year(r.to), intl)}`;
    return `${fmtDay(r.from, intl)} – ${fmtDay(r.to, intl)}${tail}`;
  }
  return `${fmtDay(r.from, intl)} ${yr(year(r.from), intl)} – ${fmtDay(r.to, intl)} ${yr(year(r.to), intl)}`;
}

/** A date field (FB `field`): white with a faint ring in light, set into the
 *  card in dark. `color-scheme` follows the theme through :root, so the native
 *  calendar popup matches too. */
// The outlined field, as every form uses (ui.tsx fieldClass).
const inputClass = cx(fieldClass, css({ display: "block" }));

const labelClass = css({ display: "grid", gap: "4px", fontSize: "12.5px", fontWeight: 500 });

/**
 * From / To, a hint, and Cancel + Done — the custom-range block. The
 * dashboard's Custom popover is just this; the Articles Date menu puts it
 * beside its presets. Mounts fresh each time its popover opens, so the fields
 * start from `value` and the first one takes focus.
 */
export function RangeFields({
  value,
  onApply,
  onCancel,
  hint,
  max,
  min,
}: {
  value: DateRange | null;
  onApply: (r: DateRange) => void;
  onCancel: () => void;
  /** One line saying what windows the screen accepts. */
  hint?: string;
  /** Latest pickable day, "YYYY-MM-DD". */
  max?: string;
  /** Earliest pickable day, "YYYY-MM-DD". */
  min?: string;
}) {
  const [from, setFrom] = useState(value?.from ?? "");
  const [to, setTo] = useState(value?.to ?? "");
  const firstRef = useRef<HTMLInputElement>(null);
  const t = useT();
  const valid = DASH_DATE_RE.test(from) && DASH_DATE_RE.test(to) && from <= to;

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  return (
    <div className={css({ display: "flex", flexDirection: "column", gap: "12px", padding: "14px 14px 12px", minWidth: 0 })}>
      <div className={css({ display: "grid", gap: "2px" })}>
        <span className={css({ fontSize: "14px", fontWeight: 600 })}>{t("core.date.pickDates")}</span>
        {hint ? (
          <span className={css({ fontSize: "12.5px", lineHeight: 1.45 })} style={{ color: ac.muted }}>
            {hint}
          </span>
        ) : null}
      </div>
      <label className={labelClass} style={{ color: ac.sub }}>
        {t("core.date.from")}
        <input ref={firstRef} type="date" value={from} min={min} max={to || max || undefined} onChange={(e) => setFrom(e.target.value)} className={inputClass} />
      </label>
      <label className={labelClass} style={{ color: ac.sub }}>
        {t("core.date.to")}
        <input type="date" value={to} min={from || min || undefined} max={max} onChange={(e) => setTo(e.target.value)} className={inputClass} />
      </label>
      <div className={css({ display: "flex", justifyContent: "flex-end", gap: "6px", marginTop: "auto" })}>
        <button type="button" onClick={onCancel} className={buttonClass("ghost", "sm")}>
          {t("action.cancel")}
        </button>
        <button type="button" disabled={!valid} onClick={() => onApply({ from, to })} className={buttonClass("primary", "sm")}>
          {t("core.date.done")}
        </button>
      </div>
    </div>
  );
}

/** The custom range on its own, in the shared popover (the dashboard's
 *  Custom). */
export function DateRangePanel({
  anchor,
  value,
  onApply,
  onClose,
  hint,
  max,
  min,
}: {
  /** The trigger's rect, measured on the click that opened the panel. */
  anchor: DOMRect;
  value: DateRange | null;
  onApply: (r: DateRange) => void;
  onClose: () => void;
  hint?: string;
  max?: string;
  min?: string;
}) {
  const t = useT();
  return (
    <Popover anchor={anchor} width={300} onClose={onClose} ariaLabel={t("core.date.customRange")}>
      <RangeFields value={value} onApply={onApply} onCancel={onClose} hint={hint} max={max} min={min} />
    </Popover>
  );
}

/**
 * The "Custom" pill with the popover under it — the dashboard puts it as the
 * last pill of its period switch (wrap it in the same `segTrack`). Picked (a
 * custom window applied) it wears the thumb and reads the window as its label.
 */
export function DateRangeControl({
  value,
  onApply,
  hint,
  max,
  min,
}: {
  value: DateRange | null;
  onApply: (r: DateRange) => void;
  hint?: string;
  max?: string;
  min?: string;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const { t, intl } = useI18n();
  // Measured on the click that opens it — an event handler, not an effect.
  const toggle = () => setAnchor((a) => (a ? null : (btnRef.current?.getBoundingClientRect() ?? null)));

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        onClick={toggle}
        aria-expanded={anchor !== null}
        aria-pressed={value !== null}
        className={cx(segButton, css({ height: "32px", padding: "0 14px", fontSize: "14px" }))}
        style={value ? segOnStyle : undefined}
      >
        <Icon name="calendar" size={14} strokeWidth={2} />
        {value ? fmtRange(value, intl) : t("core.date.custom")}
      </button>
      {anchor ? (
        <DateRangePanel
          anchor={anchor}
          value={value}
          hint={hint}
          max={max}
          min={min}
          onClose={() => setAnchor(null)}
          onApply={(r) => {
            setAnchor(null);
            onApply(r);
          }}
        />
      ) : null}
    </>
  );
}
