"use client";

import { useCallback, useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import { motion } from "../tokens";
import { storeValue, useMedia, useMounted, useStoredValue } from "./useNav";

/*
 * Where the floating island rests, and moving it — the AMS Facebook Tool's
 * behaviour and numbers, split out as in the e-menu port.
 */

/** Where the island rests: top or bottom, then left, centre or right. */
export type Spot = "tl" | "tc" | "tr" | "bl" | "bc" | "br";
const SPOTS: Spot[] = ["tl", "tc", "tr", "bl", "bc", "br"];
const SPOT_KEY = "ams-admin-island";

/*
 * On a phone the island rests only along the bottom: at the top it would sit on
 * every page's title. A top spot (saved on a wider screen, or dropped there)
 * shows at the bottom of the same side instead; the saved spot itself is kept
 * for when the window is wide again.
 */
const PHONE_QUERY = "(max-width: 639px)";
const onPhone = (spot: Spot, phone: boolean): Spot => (phone && spot[0] === "t" ? (`b${spot[1]}` as Spot) : spot);

/** How far a press may wander before it counts as a drag rather than a tap. */
const DRAG_SLOP = 6;
/** How far ahead a throw is projected when picking where it lands, in ms of travel at release speed. */
const THROW_MS = 180;

const parseSpot = (raw: string | null): Spot | null => (raw && (SPOTS as string[]).includes(raw) ? (raw as Spot) : null);

/** The spot nearest a point: thirds across the screen, halves down it. */
function spotAt(x: number, y: number): Spot {
  const col = x < window.innerWidth / 3 ? "l" : x > (window.innerWidth * 2) / 3 ? "r" : "c";
  const row = y < window.innerHeight / 2 ? "t" : "b";
  return `${row}${col}` as Spot;
}

/**
 * Drag it (or throw it) and it glides to the nearest of six spots, remembered in
 * this browser. `beforeMove` is called before any other change of place
 * (pinning, unpinning), so that change glides too.
 */
export function useIslandSpot(stripRef: RefObject<HTMLDivElement | null>, islandRef: RefObject<HTMLDivElement | null>, docked: boolean) {
  const spot = useStoredValue<Spot>(SPOT_KEY, parseSpot, "tc", "tc");
  const phone = useMedia(PHONE_QUERY, false);
  // The saved spot is only known in the browser. Until it is read the island stays
  // invisible, so it never shows at the default spot and then jumps.
  const ready = useMounted();
  const [dragging, setDragging] = useState(false);
  const place = onPhone(spot, phone);

  // Where the island was drawn just before it moved, to glide from once it is in its new place.
  const flipFrom = useRef<DOMRect | null>(null);

  // The strip is moved back to where the island was drawn, then eased to rest.
  // The island's size changes on its own transition at the same time.
  const glide = useCallback(() => {
    const stripEl = stripRef.current;
    const from = flipFrom.current;
    flipFrom.current = null;
    if (!stripEl || !from) return;
    stripEl.style.transition = "none";
    stripEl.style.transform = "";
    const to = islandRef.current?.getBoundingClientRect();
    if (!to) return;
    stripEl.style.transform = `translate(${from.left - to.left}px, ${from.top - to.top}px)`;
    // Commit the starting point before animating away from it.
    void stripEl.offsetWidth;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    stripEl.style.transition = reduced ? "none" : `transform 420ms ${motion.drawer}`;
    stripEl.style.transform = "";
  }, [stripRef, islandRef]);

  useLayoutEffect(() => {
    if (flipFrom.current) glide();
  }, [place, docked, glide]);

  const beforeMove = () => {
    flipFrom.current = islandRef.current?.getBoundingClientRect() ?? null;
  };

  // lx/ly: the last pointer position, for the throw speed. (The FB original used
  // movementX/Y, which some browsers and synthetic input leave at 0; positions
  // give the same speed everywhere.)
  const drag = useRef<{ x: number; y: number; lx: number; ly: number; t: number; vx: number; vy: number; moved: boolean; id: number } | null>(null);
  // Set when a drag ends, so the click that follows the pointerup does not open the island.
  const swallowClick = useRef(false);

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: e.timeStamp, vx: 0, vy: 0, moved: false, id: e.pointerId };
    // Held from the press, so a quick flick that leaves the circle on its first move still drags it.
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    const stripEl = stripRef.current;
    if (!d || !stripEl || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_SLOP) return;
      d.moved = true;
      setDragging(true);
    }
    // Speed from the latest stretch of movement, for the throw.
    const dt = Math.max(1, e.timeStamp - d.t);
    d.vx = (e.clientX - d.lx) / dt;
    d.vy = (e.clientY - d.ly) / dt;
    d.lx = e.clientX;
    d.ly = e.clientY;
    d.t = e.timeStamp;
    stripEl.style.transition = "none";
    stripEl.style.transform = `translate(${dx}px, ${dy}px)`;
  };

  const endDrag = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    drag.current = null;
    if (!d || !d.moved) return;
    swallowClick.current = e.type !== "pointercancel";
    setDragging(false);
    const rect = islandRef.current?.getBoundingClientRect();
    if (!rect) return;
    // A throw lands where it was heading, not just where the finger let go.
    const next = spotAt(rect.left + rect.width / 2 + d.vx * THROW_MS, rect.top + rect.height / 2 + d.vy * THROW_MS);
    flipFrom.current = rect;
    // Same resting place (e.g. a top spot on a phone): glide back now, since no re-render will.
    if (onPhone(next, phone) === place) glide();
    storeValue(SPOT_KEY, next);
  };

  /** True once for the click that ends a drag: that click should not open the island. */
  const wasDrag = () => {
    const was = swallowClick.current;
    swallowClick.current = false;
    return was;
  };

  return { place, ready, dragging, beforeMove, wasDrag, dragHandlers: { onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag } };
}
