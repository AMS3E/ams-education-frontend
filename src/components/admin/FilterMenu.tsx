"use client";

import { useRef, useState, type ReactNode } from "react";
import { css, cx } from "@/styled-system/css";
import { ac } from "./tokens";
import { Icon, type IconName } from "./icons";
import { Popover, optionClass, popFootClass, popHeadClass, popSearchClass } from "./Popover";
import { RangeFields } from "./DateRangePopover";
import { buttonClass } from "./ui";
import { useT } from "./i18n";
import type { DateRange } from "@/lib/admin/constants";

// The filters that live in a capsule toolbar (Articles' Category, Author and
// Date), as the approved design draws them:
//
//   unused  → a quiet text button: icon, label, chevron. Gray fill while its
//             menu is open.
//   used    → a blue chip (accent tint, accent ink) naming the pick, with an ×
//             that clears it. Clicking the chip reopens the menu.
//
// SINGLE pick, on the owner's call (2026-11-05): the list API filters by ONE
// category and ONE author (fast.php's `category`/`author` are single ids, and
// a list there is silently read as its first id), so the design's checkboxes
// wait until the API can take several. Picking a row applies and closes.

/* -------------------------------------------------------------------------- *
 * Trigger
 * -------------------------------------------------------------------------- */

const quietBtn = css({
  display: "inline-flex",
  alignItems: "center",
  gap: "7px",
  height: "36px",
  padding: "0 10px 0 12px",
  borderRadius: "999px",
  border: 0,
  background: "transparent",
  fontFamily: "inherit",
  fontSize: "14px",
  fontWeight: 500,
  whiteSpace: "nowrap",
  cursor: "pointer",
  color: "var(--colors-admin-sub)",
  transition: "background-color token(durations.adminFast) ease, color token(durations.adminFast) ease, border-color token(durations.adminFast) ease, box-shadow token(durations.adminFast) ease, opacity token(durations.adminFast) ease, transform token(durations.adminPress) token(easings.adminOut)",
  _motionSafe: { "&:active": { transform: "scale(0.97)" } },
  _pointerHover: { background: "var(--colors-admin-fill)", color: "var(--colors-admin-text)" },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
  "&[aria-expanded=true]": { background: "var(--colors-admin-fill)", color: "var(--colors-admin-text)" },
});

const chipWrap = css({
  display: "inline-flex",
  alignItems: "center",
  height: "36px",
  borderRadius: "999px",
  fontSize: "14px",
  fontWeight: 500,
  whiteSpace: "nowrap",
  background: "var(--colors-admin-accent-tint)",
  color: "var(--colors-admin-accent-text)",
});

const chipMain = css({
  display: "inline-flex",
  alignItems: "center",
  gap: "7px",
  height: "36px",
  padding: "0 4px 0 12px",
  borderRadius: "999px 0 0 999px",
  border: 0,
  background: "transparent",
  color: "inherit",
  fontFamily: "inherit",
  fontSize: "inherit",
  fontWeight: "inherit",
  cursor: "pointer",
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
});

const chipX = css({
  width: "30px",
  height: "36px",
  display: "grid",
  placeItems: "center",
  borderRadius: "0 999px 999px 0",
  border: 0,
  background: "transparent",
  color: "inherit",
  cursor: "pointer",
  opacity: 0.75,
  transition: "opacity token(durations.adminFast) ease",
  _pointerHover: { opacity: 1 },
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-2px" },
});

function FilterTrigger({
  btnRef,
  icon,
  label,
  picked,
  open,
  onOpen,
  onClear,
}: {
  btnRef: React.RefObject<HTMLButtonElement | null>;
  icon: IconName;
  label: string;
  /** The pick's name, or null when the filter is unused. */
  picked: string | null;
  open: boolean;
  onOpen: () => void;
  onClear: () => void;
}) {
  const t = useT();
  if (picked === null) {
    return (
      <button ref={btnRef} type="button" className={quietBtn} onClick={onOpen} aria-haspopup="dialog" aria-expanded={open}>
        <Icon name={icon} size={16} strokeWidth={2} style={{ color: ac.muted }} />
        {label}
        <Icon name="chevronDown" size={14} strokeWidth={2} style={{ color: ac.muted }} />
      </button>
    );
  }
  return (
    <span className={chipWrap} title={`${label}: ${picked}`}>
      <button ref={btnRef} type="button" className={chipMain} onClick={onOpen} aria-haspopup="dialog" aria-expanded={open}>
        <Icon name={icon} size={16} strokeWidth={2} />
        <span className={css({ maxWidth: "170px", overflow: "hidden", textOverflow: "ellipsis" })}>{picked}</span>
      </button>
      <button type="button" className={chipX} onClick={onClear} aria-label={t("core.filter.clear", { label: label.toLowerCase() })}>
        <Icon name="x" size={14} strokeWidth={2.2} />
      </button>
    </span>
  );
}

/* -------------------------------------------------------------------------- *
 * List filter (Category, Author)
 * -------------------------------------------------------------------------- */

export interface FilterOption {
  value: string;
  label: string;
  /** A second line (the author's Khmer name). */
  sub?: string;
  /** Tree depth, for an indented category list; ignored while searching. */
  depth?: number;
  /** Something drawn before the label (an author's initials). */
  lead?: ReactNode;
  /** Extra text the search box matches on (e.g. the Khmer name). */
  keywords?: string;
}

export function FilterMenu({
  icon,
  label,
  options,
  value,
  onSelect,
  open,
  onToggle,
  onClose,
  searchPlaceholder,
  noMatch,
  width = 300,
  searchable = true,
}: {
  icon: IconName;
  label: string;
  options: FilterOption[];
  /** The picked value, "" for none. */
  value: string;
  onSelect: (value: string) => void;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  searchPlaceholder: string;
  /** "No category matches" — the query is appended. */
  noMatch: string;
  width?: number;
  /** false = no search box: a short fixed list (the Articles status, five
   *  entries) reads at a glance. */
  searchable?: boolean;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const [q, setQ] = useState("");
  const t = useT();
  const picked = value ? (options.find((o) => o.value === value)?.label ?? null) : null;

  const openMenu = () => {
    // Measured on the click that opens it — an event handler, not an effect.
    setAnchor(btnRef.current?.getBoundingClientRect() ?? null);
    setQ("");
    onToggle();
  };

  const needle = q.trim().toLowerCase();
  const shown = needle
    ? options.filter((o) => `${o.label} ${o.sub ?? ""} ${o.keywords ?? ""}`.toLowerCase().includes(needle))
    : options;

  const pick = (v: string) => {
    onSelect(v);
    onClose();
  };

  return (
    <span className={css({ display: "inline-flex" })}>
      <FilterTrigger btnRef={btnRef} icon={icon} label={label} picked={picked} open={open} onOpen={openMenu} onClear={() => onSelect("")} />
      {open && anchor ? (
        <Popover anchor={anchor} width={width} onClose={onClose} ariaLabel={t("core.filter.by", { label: label.toLowerCase() })}>
          {searchable ? (
          <div className={css({ position: "relative", padding: "8px 8px 4px", flex: "none" })}>
            <Icon name="search" size={15} strokeWidth={2} style={{ position: "absolute", left: 18, top: 17, color: ac.muted, pointerEvents: "none" }} />
            <input
              autoFocus
              type="search"
              className={popSearchClass}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                // Enter takes the first match — type a few letters, press Enter.
                if (e.key === "Enter" && shown[0]) {
                  e.preventDefault();
                  pick(shown[0].value);
                }
              }}
            />
          </div>
          ) : null}
          <div role="listbox" aria-label={label} className={css({ flex: "1 1 auto", minHeight: 0, maxHeight: "300px", overflowY: "auto", overscrollBehavior: "contain", padding: "4px 6px 6px" })}>
            {shown.map((o) => {
              const on = o.value === value;
              return (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  aria-selected={on}
                  className={optionClass}
                  style={{ fontWeight: on ? 500 : 400, paddingLeft: needle ? 10 : 10 + (o.depth ?? 0) * 14 }}
                  onClick={() => pick(o.value)}
                >
                  {o.lead}
                  <span className={css({ display: "grid", minWidth: 0, flex: 1, lineHeight: 1.35 })}>
                    <span className={css({ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" })}>{o.label}</span>
                    {o.sub ? (
                      <span className={css({ fontSize: "12px", fontWeight: 400, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" })} style={{ color: ac.muted }}>
                        {o.sub}
                      </span>
                    ) : null}
                  </span>
                  {on ? <Icon name="check" size={16} strokeWidth={2} style={{ color: ac.accentText, flex: "none" }} /> : null}
                </button>
              );
            })}
            {shown.length === 0 ? (
              <div className={css({ padding: "14px 10px", fontSize: "13px" })} style={{ color: ac.muted }}>
                {noMatch} “{q.trim()}”.
              </div>
            ) : null}
          </div>
          {value ? (
            <div className={popFootClass}>
              <span className={css({ flex: 1, fontSize: "13px", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" })} style={{ color: ac.muted }}>
                {picked}
              </span>
              <button type="button" className={buttonClass("ghost", "sm")} onClick={() => pick("")}>
                {t("core.clear")}
              </button>
            </div>
          ) : null}
        </Popover>
      ) : null}
    </span>
  );
}

/* -------------------------------------------------------------------------- *
 * Date filter: presets on the left, From / To + Done on the right
 * -------------------------------------------------------------------------- */

export function DateFilter({
  presets,
  preset,
  range,
  chipLabel,
  onPreset,
  onRange,
  open,
  onToggle,
  onClose,
}: {
  /** "" = Any time. */
  presets: { value: string; label: string }[];
  /** The applied preset value ("" when none or when a custom range is on). */
  preset: string;
  /** The applied custom range, or null. */
  range: DateRange | null;
  /** The chip's text when a date filter is on, null when off. */
  chipLabel: string | null;
  onPreset: (value: string) => void;
  onRange: (r: DateRange) => void;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
}) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const t = useT();

  const openMenu = () => {
    setAnchor(btnRef.current?.getBoundingClientRect() ?? null);
    onToggle();
  };

  return (
    <span className={css({ display: "inline-flex" })}>
      <FilterTrigger btnRef={btnRef} icon="calendar" label={t("core.filter.date")} picked={chipLabel} open={open} onOpen={openMenu} onClear={() => onPreset("")} />
      {open && anchor ? (
        <Popover anchor={anchor} width={470} minBelow={330} onClose={onClose} ariaLabel={t("core.filter.byDate")}>
          <div className={cx(css({ display: "grid", gridTemplateColumns: "168px minmax(0, 1fr)" }))}>
            <div className={css({ padding: "6px" })} style={{ borderRight: `1px solid ${ac.rowLine}` }}>
              <div className={popHeadClass}>{t("core.filter.postDate")}</div>
              {presets.map((p) => {
                const on = !range && p.value === preset;
                return (
                  <button
                    key={p.value || "any"}
                    type="button"
                    role="menuitemradio"
                    aria-checked={on}
                    className={optionClass}
                    style={{ fontWeight: on ? 500 : 400 }}
                    onClick={() => {
                      onPreset(p.value);
                      onClose();
                    }}
                  >
                    <span className={css({ flex: 1 })}>{p.label}</span>
                    {on ? <Icon name="check" size={16} strokeWidth={2} style={{ color: ac.accentText, flex: "none" }} /> : null}
                  </button>
                );
              })}
            </div>
            <RangeFields
              value={range}
              hint={t("core.filter.dateHint")}
              onCancel={onClose}
              onApply={(r) => {
                onRange(r);
                onClose();
              }}
            />
          </div>
        </Popover>
      ) : null}
    </span>
  );
}
