"use client";

import { useLayoutEffect, useRef } from "react";
import type { MouseEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { css, cx } from "@/styled-system/css";
import { ac } from "./tokens";

// The pill switches' sliding thumb (owner, 2026-11-10: "super snappy, I need
// some motion"). The white "picked" pill is no longer each item's own
// background: it is ONE element behind the items that glides to whichever item
// is picked. Every pill switch draws it: `Segmented`, the dashboard's period
// switch, the vertical theme switch and the page tabs (`PageTabs`).
//
// How a track uses it: the track is `position: relative` (segTrack and
// Segmented already are), `<SegThumb active={…} />` is its FIRST child, and
// the picked item is marked `aria-pressed="true"` (buttons) or `data-seg-on`
// (links). `segButton` sits above the thumb (z-index 1).
//
// `active` is REQUIRED and must change whenever the pick changes. This app
// runs the React Compiler (next.config reactCompiler: true), which skips
// re-rendering a child whose props did not change: a bare `<SegThumb />` was
// never re-rendered when its parent picked another item, so the label turned
// dark but the white pill stayed put (2026-11-10, the dashboard's period
// switches stuck on "30 days"). The value itself is not read; it is the signal.
//
// Page tabs are links, so the switch is drawn by EACH page. To still glide,
// the click remembers where the thumb was (`handoff`), and the NEXT page's
// thumb, the first time it is on screen, slides from there to its own tab:
// ONE slide, start to finish, exactly like a switch that stays on screen.
// (Until 2026-11-10 the old page slid first and the new page tried to carry
// the slide on from a guessed midpoint; restarting the ease-out half-way read
// as the thumb "restarting from the first tab in a flash".)

const DURATION = 280;
const EASE = "cubic-bezier(0.23, 1, 0.32, 1)"; // = easings.adminOut

type Box = { x: number; y: number; w: number; h: number };

/** Where each page-tab group's thumb last sat, and the click that left it. */
const lastBox = new Map<string, Box>();
const handoff = new Map<string, { from: Box; at: number }>();
/** A click older than this is not a "switch": the next page just shows its
 *  tab (e.g. a slow first load, or the page was opened some other way). */
const HANDOFF_MAX_AGE = 2000;

function reducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Hidden right now (a `display: none` ancestor): React keeps a page that is
 *  being swapped in, or one kept for "back", invisible, and anything measured
 *  then reads as zero size at the far left. The thumb must not take that as a
 *  place: sliding from it to the real tab once the page shows was the
 *  "restarts from the first tab" flash (2026-11-10). */
function isHidden(track: HTMLElement): boolean {
  return track.offsetParent === null || track.offsetWidth === 0;
}

function apply(el: HTMLElement, b: Box, ms: number) {
  el.style.transition = ms > 0 ? `transform ${ms}ms ${EASE}, width ${ms}ms ${EASE}, height ${ms}ms ${EASE}` : "none";
  el.style.transform = `translate(${b.x}px, ${b.y}px)`;
  el.style.width = `${b.w}px`;
  el.style.height = `${b.h}px`;
}

const thumbClass = css({
  position: "absolute",
  top: 0,
  left: 0,
  zIndex: 0,
  borderRadius: "999px",
  pointerEvents: "none",
  willChange: "transform",
});

/** The gliding thumb. `active` = the picked value (any string or number that
 *  changes with the pick; see the note at the top). `memoryKey` names a
 *  page-tab group, so the next page's switch can pick the slide up where this
 *  one left it. */
export function SegThumb({ active, memoryKey }: { active: string | number | null; memoryKey?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const placed = useRef<Box | null>(null);

  // Runs whenever the pick (`active`) changes, and on mount.
  useLayoutEffect(() => {
    const el = ref.current;
    const track = el?.parentElement;
    if (!el || !track) return;
    // Not measurable while hidden: forget the place, so the first measure once
    // it shows puts the thumb straight on its tab (no slide from nowhere).
    if (isHidden(track)) {
      placed.current = null;
      return;
    }
    const on = track.querySelector<HTMLElement>(':scope > [aria-pressed="true"], :scope > [data-seg-on]');
    if (!on) {
      el.style.opacity = "0";
      placed.current = null;
      return;
    }
    el.style.opacity = "1";
    const to: Box = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
    const prev = placed.current;
    const motion = !reducedMotion();

    if (!prev) {
      firstPlace(el, to, memoryKey);
    } else if (prev.x === to.x && prev.y === to.y && prev.w === to.w && prev.h === to.h) {
      if (!prev) apply(el, to, 0);
    } else {
      apply(el, to, motion ? DURATION : 0);
    }
    placed.current = to;
    if (memoryKey) lastBox.set(memoryKey, to);
  }, [active, memoryKey]);

  // A label that changes width (the Custom pill reads its window), a late web
  // font, or the page being shown / hidden moves or resizes the items without
  // a render: follow them INSTANTLY. Only a change of pick slides; a layout
  // shift that slid looked like the thumb jumping on its own.
  useLayoutEffect(() => {
    const el = ref.current;
    const track = el?.parentElement;
    if (!el || !track || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (isHidden(track)) {
        placed.current = null;
        return;
      }
      const on = track.querySelector<HTMLElement>(':scope > [aria-pressed="true"], :scope > [data-seg-on]');
      if (!on) return;
      const to: Box = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight };
      const p = placed.current;
      if (p && p.x === to.x && p.y === to.y && p.w === to.w && p.h === to.h) return;
      el.style.opacity = "1";
      // First time on screen (the page was hidden when it mounted): the same
      // first placement as above, including a page tab switch's slide.
      if (!p) firstPlace(el, to, memoryKey);
      else apply(el, to, 0);
      placed.current = to;
      if (memoryKey) lastBox.set(memoryKey, to);
    });
    ro.observe(track);
    for (const child of Array.from(track.children)) if (child !== el) ro.observe(child);
    return () => ro.disconnect();
  }, [memoryKey]);

  return <span ref={ref} aria-hidden className={thumbClass} style={{ background: ac.thumb, boxShadow: ac.shadowThumb, opacity: 0 }} />;
}

/** The thumb's first placement once it is on screen: a page tab switch that
 *  was just clicked slides from the tab it left (the whole slide, here, on
 *  the new page); anything else is simply put on its item. */
function firstPlace(el: HTMLElement, to: Box, memoryKey: string | undefined) {
  const h = memoryKey ? handoff.get(memoryKey) : undefined;
  if (memoryKey) handoff.delete(memoryKey);
  if (h && !reducedMotion() && performance.now() - h.at < HANDOFF_MAX_AGE) {
    apply(el, h.from, 0);
    void el.offsetWidth; // commit the start before the slide
    apply(el, to, DURATION);
  } else {
    apply(el, to, 0);
  }
}

/** Remember where a page-tab group's thumb is, at the click that leaves it. */
function noteHandoff(memoryKey: string) {
  const from = lastBox.get(memoryKey);
  if (from) handoff.set(memoryKey, { from, at: performance.now() });
}

const tabClass = css({
  height: "32px",
  padding: "0 14px",
  fontSize: "14px",
  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
});

/**
 * A page header's section switch (Articles / Categories / Tags, Programs /
 * Menus, People / Roles): pill links with the gliding thumb. The click only
 * notes where the thumb stands; the NEXT page's switch does the whole slide,
 * from that tab to its own, as soon as it is on screen.
 */
export function PageTabs({
  group,
  ariaLabel,
  tabs,
  isActive,
  trackClass,
  buttonClass,
}: {
  /** Names this switch across pages, e.g. "articles". */
  group: string;
  ariaLabel: string;
  tabs: { label: string; href: string }[];
  isActive: (href: string, pathname: string) => boolean;
  trackClass: string;
  buttonClass: string;
}) {
  const pathname = usePathname();

  const onClick = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    // A new-tab / new-window click leaves this page where it is.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (isActive(href, pathname)) return;
    noteHandoff(group);
  };
  const activeHref = tabs.find((t) => isActive(t.href, pathname))?.href ?? null;

  return (
    <nav aria-label={ariaLabel} className={trackClass}>
      <SegThumb active={activeHref} memoryKey={group} />
      {tabs.map((t) => {
        const current = isActive(t.href, pathname);
        const on = current;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={current ? "page" : undefined}
            data-seg-on={on || undefined}
            onClick={(e) => onClick(e, t.href)}
            className={cx(buttonClass, tabClass)}
            style={on ? { color: ac.text } : undefined}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
