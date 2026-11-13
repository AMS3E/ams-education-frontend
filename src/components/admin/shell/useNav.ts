"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

/*
 * The admin menu's mode, remembered in this browser — a port of the AMS Facebook
 * Tool's `useNav` (components/Island.tsx), split into its own file the way the
 * e-menu port did it.
 *
 * One change from both: saved values and media queries are read with
 * useSyncExternalStore rather than set in an effect, which is what this repo's
 * React-compiler lint asks for (no setState in an effect) and keeps a second
 * tab in step through the `storage` event.
 */

/**
 * pinned: the panel docked at the left as a sidebar.
 * slim: the sidebar narrowed to its icons.
 *
 * Below WIDE_QUERY the menu is always the floating round button that opens
 * into a panel, whatever was picked: there is no room for a sidebar. On a wide
 * screen it is always docked (owner, 2026-11-10): the "float" choice was
 * removed from desktop, where a menu floating over the page mostly got in the
 * way. A browser that saved "float" earlier reads it as "pinned".
 */
export type NavMode = "pinned" | "slim";

const MODE_KEY = "ams-admin-nav";

/** Below this the sidebar would crowd the page, so the island floats whatever was picked. */
const WIDE_QUERY = "(min-width: 1024px)";

/** The docked sidebar's widths, and its gap from the screen edges. */
export const SIDEBAR = { full: 288, slim: 72, edge: 16 };

/* -------------------------------------------------------------------------- *
 * Small external stores: a localStorage key, a media query, "mounted".
 * -------------------------------------------------------------------------- */

const keyListeners = new Map<string, Set<() => void>>();

/** Read a remembered value; `parse` returns null for anything unknown. */
export function useStoredValue<T>(key: string, parse: (raw: string | null) => T | null, fallback: T, serverValue: T): T {
  const subscribe = useCallback(
    (cb: () => void) => {
      let set = keyListeners.get(key);
      if (!set) keyListeners.set(key, (set = new Set()));
      set.add(cb);
      const onStorage = (e: StorageEvent) => {
        if (e.key === key) cb();
      };
      window.addEventListener("storage", onStorage);
      return () => {
        set.delete(cb);
        window.removeEventListener("storage", onStorage);
      };
    },
    [key],
  );
  const read = () => {
    try {
      return parse(localStorage.getItem(key)) ?? fallback;
    } catch {
      return fallback; // storage unavailable: the default
    }
  };
  return useSyncExternalStore(subscribe, read, () => serverValue);
}

/** Remember a value, and tell every reader in this tab. */
export function storeValue(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: it lasts for this visit */
  }
  keyListeners.get(key)?.forEach((cb) => cb());
}

/** A media query, live. `serverValue` is what the server renders. */
export function useMedia(query: string, serverValue: boolean): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => serverValue);
}

const noop = () => () => {};

/** False on the server and during hydration, true after: saved choices are only known in the browser. */
export function useMounted(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

/* -------------------------------------------------------------------------- */

export interface Nav {
  /** What was picked: pinned or slim (it only shows on a wide screen). */
  mode: NavMode;
  setMode: (mode: NavMode) => void;
  /** Showing as a sidebar: the window is wide enough (below it, the floating menu). */
  docked: boolean;
  slim: boolean;
  /** The saved choice has been read; until then the island stays invisible, so nothing jumps. */
  ready: boolean;
  /** Changes animate. Off for the first paint, so a saved mode is simply there on arrival. */
  animate: boolean;
}

// "float" was a choice until 2026-11-10; a browser that saved it gets the sidebar.
const parseMode = (raw: string | null): NavMode | null => (raw === "slim" ? "slim" : raw === "pinned" || raw === "float" ? "pinned" : null);

/** The navigation's mode, remembered in this browser. Shared by the shell (to make room) and the island. */
export function useNav(): Nav {
  // A first visit opens on the full sidebar; after that, whatever was last picked. The server
  // renders the first-visit layout (pinned, wide), so the common case never shifts on load.
  const mode = useStoredValue<NavMode>(MODE_KEY, parseMode, "pinned", "pinned");
  const wide = useMedia(WIDE_QUERY, true);
  const ready = useMounted();
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    // Two frames: the first paints the saved state as it is, the second turns animation on.
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => setAnimate(true));
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const setMode = useCallback((next: NavMode) => storeValue(MODE_KEY, next), []);

  const docked = wide;
  return { mode, setMode, docked, slim: docked && mode === "slim", ready, animate };
}
