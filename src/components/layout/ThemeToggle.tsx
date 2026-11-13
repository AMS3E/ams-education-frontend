"use client";

import { useSyncExternalStore } from "react";
import { css } from "@/styled-system/css";
import { SunIcon, MoonIcon, MonitorIcon } from "@/components/icons";

/**
 * Cycles the page through light → dark → system by flipping `data-theme` on
 * <html>. The colors live in Panda semantic tokens (see panda.config.ts), which
 * emit CSS variables scoped to `[data-theme="dark"]`.
 *
 * Three modes: light, dark, and SYSTEM — follow the visitor's OS light/dark
 * setting, live (2026-11-05; this used to be "auto", dark 18:00–06:00 on the
 * clock, and a stored "auto" now reads as "system"). The preference persists to
 * localStorage and is applied before paint by a script in the root layout; the
 * admin's ThemeControl writes the same key. Keep the three in step.
 */
type Mode = "light" | "dark" | "system";

const ORDER: Mode[] = ["light", "dark", "system"];

const DARK_QUERY = "(prefers-color-scheme: dark)";

const isDark = (mode: Mode) => (mode === "system" ? window.matchMedia(DARK_QUERY).matches : mode === "dark");

function apply(mode: Mode) {
  const root = document.documentElement;
  if (isDark(mode)) {
    root.setAttribute("data-theme", "dark");
  } else {
    root.removeAttribute("data-theme");
  }
}

function readSaved(): Mode {
  try {
    const saved = localStorage.getItem("ams-theme");
    if (saved === "dark") return "dark";
    if (saved === "system" || saved === "auto") return "system";
  } catch {
    // ignore storage failures (private mode, etc.)
  }
  return "light";
}

/* The stored mode is external state (localStorage, also written by the admin's
 * ThemeControl), so it is read with useSyncExternalStore — no setState in an
 * effect, and no first render with the wrong icon. Same-tab writes notify
 * through `listeners`; the OS watcher repaints while the mode is "system". */
let listeners: (() => void)[] = [];

function subscribe(cb: () => void) {
  listeners.push(cb);
  const mql = window.matchMedia(DARK_QUERY);
  const onOsChange = () => {
    if (readSaved() === "system") apply("system");
  };
  window.addEventListener("storage", cb);
  mql.addEventListener("change", onOsChange);
  return () => {
    listeners = listeners.filter((l) => l !== cb);
    window.removeEventListener("storage", cb);
    mql.removeEventListener("change", onOsChange);
  };
}

const serverMode = (): Mode => "light";

export default function ThemeToggle() {
  const mode = useSyncExternalStore(subscribe, readSaved, serverMode);

  function toggle() {
    const next = ORDER[(ORDER.indexOf(mode) + 1) % ORDER.length];
    apply(next);
    try {
      localStorage.setItem("ams-theme", next);
    } catch {
      // ignore storage failures (private mode, etc.)
    }
    listeners.forEach((l) => l());
  }

  const label =
    mode === "light" ? "Theme: light. Switch to dark" : mode === "dark" ? "Theme: dark. Switch to system" : "Theme: system. Switch to light";

  return (
    <span
      onClick={toggle}
      role="button"
      aria-label={label}
      title={label}
      className={css({
        display: "inline-flex",
        color: "#595959",
        cursor: "pointer",
        userSelect: "none",
        transition: "color .2s",
        _hover: { color: "#000" },
      })}
    >
      {mode === "light" ? <MoonIcon size={19} /> : mode === "dark" ? <MonitorIcon size={19} /> : <SunIcon size={19} />}
    </span>
  );
}
