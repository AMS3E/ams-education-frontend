"use client";

import { useSyncExternalStore } from "react";
import { cx, css } from "@/styled-system/css";
import { segButton, segOnStyle } from "./ui";
import { SegThumb } from "./SegThumb";
import { Icon, type IconName } from "./icons";
import { useT } from "./i18n";
import type { MessageKey } from "@/lib/i18n";

/* -------------------------------------------------------------------------- *
 * Theme control: Light / Dark / System, in the sidebar foot.
 *
 * This reuses the SITE's existing mechanism rather than adding a second one:
 * the root layout ships a pre-paint script that reads `ams-theme` from
 * localStorage and stamps `data-theme` on <html>, and the public header's
 * ThemeToggle writes the same key. Two mechanisms would fight over the same
 * attribute.
 *
 * "system" follows the OS light/dark setting, live (2026-11-05, owner's call).
 * It replaced "auto", which followed the CLOCK (dark 18:00–06:00); a stored
 * "auto" is read as "system", so nobody's saved choice breaks. The same rule
 * lives in src/app/layout.tsx and src/components/layout/ThemeToggle.tsx — keep
 * the three in step.
 * -------------------------------------------------------------------------- */

type Mode = "light" | "dark" | "system";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function applyTheme(mode: Mode) {
  const dark = mode === "system" ? window.matchMedia(DARK_QUERY).matches : mode === "dark";
  const root = document.documentElement;
  if (dark) root.setAttribute("data-theme", "dark");
  else root.removeAttribute("data-theme");
}

/* The stored mode is EXTERNAL state — it lives in localStorage, is written by
 * the public site's toggle as well as this one, and is applied before React
 * ever runs by the root layout's pre-paint script. So it is read with
 * useSyncExternalStore rather than mirrored into component state in an effect,
 * which is both what the repo's React-compiler lint requires and the reason it
 * requires it: the effect version renders once with the wrong value and then
 * corrects itself.
 *
 * `storage` only fires in OTHER documents, so same-tab writes notify through
 * our own listener set. The OS setting is watched here too: while the mode is
 * "system", a flip of the OS (macOS at sunset) repaints straight away. */
let listeners: (() => void)[] = [];

function subscribeTheme(cb: () => void) {
  listeners.push(cb);
  const mql = window.matchMedia(DARK_QUERY);
  const onOsChange = () => {
    if (readMode() === "system") applyTheme("system");
  };
  window.addEventListener("storage", cb);
  mql.addEventListener("change", onOsChange);
  return () => {
    listeners = listeners.filter((l) => l !== cb);
    window.removeEventListener("storage", cb);
    mql.removeEventListener("change", onOsChange);
  };
}

function readMode(): Mode {
  try {
    const v = localStorage.getItem("ams-theme");
    if (v === "dark") return "dark";
    if (v === "system" || v === "auto") return "system";
    return "light";
  } catch {
    return "light";
  }
}

/** The server has no localStorage, and the pre-paint script has not run yet at
 *  render time — so both sides agree on "light" and the script's stamp on
 *  <html> is what actually paints. No hydration mismatch, no flash. */
const serverMode = (): Mode => "light";

function writeMode(mode: Mode) {
  try {
    localStorage.setItem("ams-theme", mode);
  } catch {
    // private mode / storage disabled — the attribute still applies for now
  }
  applyTheme(mode);
  listeners.forEach((l) => l());
}

const OPTIONS: { value: Mode; labelKey: MessageKey }[] = [
  { value: "light", labelKey: "theme.light" },
  { value: "dark", labelKey: "theme.dark" },
  { value: "system", labelKey: "theme.system" },
];

const ICONS: Record<Mode, IconName> = { light: "sun", dark: "moon", system: "monitor" };

/** Icons only (sun / moon / screen), each pill with its name as a tooltip and
 *  an aria-label. In a ROW in the sidebar foot, beside the language (owner's
 *  pick "A", 2026-11-12: it used to be a full-width row of words);
 *  `vertical` stacks them for the slim (72px) sidebar. */
export default function ThemeControl({ vertical = false }: { vertical?: boolean }) {
  const mode = useSyncExternalStore(subscribeTheme, readMode, serverMode);
  const t = useT();
  const options = OPTIONS.map((o) => ({ value: o.value, label: t(o.labelKey) }));

  return (
    <div
      role="group"
      aria-label={t("theme.label")}
      className={cx(
        css({ position: "relative", display: "inline-flex", flex: "none", borderRadius: "999px", background: "var(--colors-admin-fill)" }),
        // In the row the pills touch (no gap): the language beside them needs
        // every pixel of the 264px foot.
        vertical ? css({ flexDirection: "column", gap: "2px", padding: "3px" }) : css({ padding: "4px" }),
      )}
    >
      <SegThumb active={mode} />
      {options.map((o) => {
        const on = o.value === mode;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            aria-label={o.label}
            title={o.label}
            onClick={() => writeMode(o.value)}
            className={cx(
              segButton,
              css({ padding: 0, _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" } }),
              vertical ? css({ width: "30px", height: "26px" }) : css({ width: "32px", height: "32px" }),
            )}
            style={on ? segOnStyle : undefined}
          >
            <Icon name={ICONS[o.value]} size={vertical ? 14 : 16} strokeWidth={2} />
          </button>
        );
      })}
    </div>
  );
}
