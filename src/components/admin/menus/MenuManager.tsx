"use client";

import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import { css, cx } from "@/styled-system/css";
import { ac } from "../tokens";
import { Icon } from "../icons";
import { Surface, PageHeader, Button, Field, Input, EmptyState, GroupHeading, SavedPill, Segmented, buttonClass, fieldClass, pictureSlotClass, PictureSlotEmpty, DeleteButton, Toast } from "../ui";
import { Bar, SkeletonKeyframes } from "../Skeleton";
import RefreshButton from "../RefreshButton";
import Dialog from "../Dialog";
import MediaPicker from "../MediaPicker";
import type { MenuItem, MenuSummary } from "@/lib/admin/menus";
import { fullSizeUrl } from "@/lib/admin/image-url";
import { addMenuItem, deleteMenuItem, reorderMenuItems, updateMenuItem, type MenuLink } from "@/lib/admin/menu-actions";
import { PROGRAM_POST_TYPE } from "@/lib/admin/constants";
import { usePrograms } from "@/lib/admin/queries";
import ProgramPicker from "./ProgramPicker";
import ProgramsTabs from "../programs/ProgramsTabs";
import { useT } from "../i18n";

/* -------------------------------------------------------------------------- *
 * The Menus screen (redesigned 2026-11-06): the program-icon strip under the
 * public site's header (មាតិកាឌីជីថល) — in WordPress, the nav menu "AMS
 * Infotainment Third Menu", edited there through Appearance → Menus with the
 * Menu Image plugin's panel per item.
 *
 *   Program strip  23 items ─────────────────────────────────────────
 *   Drag a card to move it. Click a card to edit it.
 *   ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐
 *   │1 ▓LOGO▓│ │2 ▓LOGO▓│ │3 ▓LOGO▓│ │4 ┄┄┄┄┄ │ │  ...   │
 *   │ Name   │ │ Name   │ │ Name   │ │ Name   │ │        │
 *   │        │ │        │ │        │ │ hidden │ │        │
 *   └────────┘ └────────┘ └────────┘ └────────┘ └────────┘
 *
 * THE STAGE (2026-11-06, owner pick "1 + 2" off the design canvas): a black
 * banner above the cards copying the site's strip — "មាតិកាឌីជីថល:" and the
 * logos at their real 36px rendition. Pointing at a card (or a logo) lights
 * that logo up and dims the rest; while a card is dragged the stage follows
 * the new order live. It is the old preview strip, but tied to the cards.
 * Each card's logo also sits on the strip's black, because the logos are
 * drawn for it — several are white and vanished on the admin's light page.
 *
 *  - Drag a card to reorder (LIVELY, the other half of the pick): a POINTER
 *    drag, not HTML drag-and-drop, because a native drag image cannot be
 *    tilted or lifted. The picked-up card floats under the pointer tilted,
 *    its place in the grid turns into a dashed landing slot, the other cards
 *    SLIDE aside (FLIP animation off offsetLeft/Top), and the card settles
 *    with a small bounce on drop. Escape cancels. All motion is skipped under
 *    reduced motion. Mouse and pen only — on touch the page must still
 *    scroll, so phones move items with the drawer's Position select (also
 *    the keyboard route).
 *    Hit-testing uses each card's LAID-OUT box (offsetLeft/Top), never its
 *    on-screen rect: a card still sliding aside would otherwise pass back
 *    under the pointer and swap straight back (the 2026-11-06 flicker). A
 *    re-order during a slide re-aims it from where the card is drawn.
 *  - Moving is a DRAFT (owner pick 2026-11-06): drags and the drawer's
 *    Position only rearrange the screen, and a bar says "not saved yet" with
 *    Save order / Cancel. Nothing goes to WordPress until Save order. A failed
 *    save keeps the draft on screen with the reason, so a retry writes only
 *    what still differs. Leaving the page with a draft asks first (tab close,
 *    refresh, and in-app links; browser Back is not intercepted).
 *  - Click a card → the edit drawer (icon, name, link, position, remove).
 *    "Add item" opens the same drawer empty, so a new item gets its icon as it
 *    is created — an item without one is skipped by the public strip.
 *  - Saves are optimistic: the drawer closes, the card shows the new values at
 *    once ("Saving…"), and a refusal reopens the drawer with what was typed
 *    and the reason.
 *
 * ICONS: the icon is the item's FEATURED IMAGE (`_thumbnail_id`), writable
 * since ams-frontend-api 1.7.6 (see updateMenuItem). The URL WordPress gives
 * is the strip's own 36px rendition (parsed from the rendered title); the
 * cards show the original upload instead (fullSizeUrl) so a logo blown up to
 * card size stays sharp, falling back to the rendition if that guess fails.
 * -------------------------------------------------------------------------- */

/** The public strip's background. Not a theme token on purpose: the logos are
 *  drawn for the site's black header, in both admin themes. */
const STRIP_BG = "#000000";

/** What a card shows: a server item with any in-flight edit laid over it, or a
 *  brand-new item still being created (negative id, no `item`). */
interface Card {
  id: number;
  label: string;
  url: string;
  /** The program this item is tied to (post id); 0 = a typed link. */
  program: number;
  icon: string;
  iconId: number;
  pending: boolean;
  item: MenuItem | null;
}

/** The drawer's form values. `icon.url` is for showing; `icon.id` is saved. */
interface Draft {
  label: string;
  /** The typed link; ignored when `programId` is set. */
  url: string;
  /** The picked program's post id; 0 = the typed link is used. */
  programId: number;
  icon: { id: number; url: string } | null;
  /** 1-based; edit mode only. */
  position: number;
}

type Override = Pick<Card, "label" | "url" | "program" | "icon" | "iconId">;

/** The program an item is tied to, or 0 for a typed link. */
const tiedProgram = (it: MenuItem) => (it.type === "post_type" && it.object === PROGRAM_POST_TYPE ? it.objectId : 0);

type DrawerState = { id: number | "new"; draft?: Draft; error?: string };

const sameIds = (a: number[], b: number[]) => a.length === b.length && a.every((id, i) => id === b[i]);

/** The draft order laid over the server's: ids the server no longer has drop
 *  out, and ids the draft never saw (an item added since) join at the end. */
function arrange(draft: number[] | null, serverIds: number[]): number[] {
  if (!draft) return serverIds;
  const have = new Set(serverIds);
  const inDraft = new Set(draft);
  return [...draft.filter((id) => have.has(id)), ...serverIds.filter((id) => !inDraft.has(id))];
}

function without<T>(record: Record<number, T>, id: number): Record<number, T> {
  const next = { ...record };
  delete next[id];
  return next;
}

export default function MenuManager({
  menu,
  items,
  loading,
  error: loadError,
  fetchedAt,
  refreshing,
  onRefresh,
  onMutated,
}: {
  menu: MenuSummary | null;
  items: MenuItem[];
  loading: boolean;
  error: boolean;
  fetchedAt: number | undefined;
  refreshing: boolean;
  onRefresh: () => void;
  onMutated: () => void;
}) {
  const t = useT();
  /** The draft order on screen (ids), not yet in WordPress until Save order;
   *  null = the server's order. */
  const [localOrder, setLocalOrder] = useState<number[] | null>(null);
  const [orderSaving, setOrderSaving] = useState(false);
  /** The order saved; the refetch that will show it hasn't landed yet. Keeps
   *  the bar from flashing "not saved" in between. */
  const [orderJustSaved, setOrderJustSaved] = useState(false);
  const [dragId, setDragId] = useState<number | null>(null);
  /** The floating copy under the pointer while a card is dragged. */
  const [ghost, setGhost] = useState<{ x: number; y: number; offX: number; offY: number; w: number } | null>(null);
  const [hoverId, setHoverId] = useState<number | null>(null);
  /** Bumped on each drop so the dropped card plays its settle bounce. */
  const [settle, setSettle] = useState<{ id: number; n: number } | null>(null);
  const [overrides, setOverrides] = useState<Record<number, Override>>({});
  const [pending, setPending] = useState<Record<number, true>>({});
  const [adds, setAdds] = useState<(Card & { done: boolean })[]>([]);
  /** Position numbers this screen wrote since the last fetch. Re-reading the
   *  menu takes ~8s; a second Save order inside that window compared against
   *  the OLD numbers, skipped rows that did need a write, and an item landed
   *  one place off (owner, 2026-11-17). Save order compares against these. */
  const [written, setWritten] = useState<Record<number, number>>({});
  const [removed, setRemoved] = useState<Record<number, true>>({});
  const [drawer, setDrawer] = useState<DrawerState | null>(null);
  const [delBusy, setDelBusy] = useState(false);
  const [delError, setDelError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [savedText, setSavedText] = useState("");
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Ids for cards still being created: negative, so never a real item id. */
  const tempSeq = useRef(0);
  const cardEls = useRef(new Map<number, HTMLElement>());
  const gridEl = useRef<HTMLDivElement | null>(null);
  /** Each card's running FLIP slide, so a new re-order can re-aim it. */
  const slides = useRef(new Map<number, Animation>());
  /** The order when the current drag began: what Escape goes back to. */
  const dragStart = useRef<number[] | null>(null);
  /** Read by the leave-page guards, which are wired once. */
  const dirtyRef = useRef(false);
  /** The leave-page question, in the reader's language (read by the guards). */
  const leaveMsg = useRef("");
  /** Each card's last laid-out spot (offsetLeft/Top: immune to page scroll
   *  and to the transforms the animations apply), for the FLIP slide. */
  const lastPos = useRef(new Map<number, { x: number; y: number }>());
  const press = useRef<{ id: number; sx: number; sy: number; offX: number; offY: number; w: number; started: boolean } | null>(null);
  /** A drag ends in a click event on the same card; this swallows it. */
  const suppressClick = useRef(false);
  /** Ends a drag in progress — kept so an unmount mid-drag can clean up. */
  const endDrag = useRef<((cancelled: boolean) => void) | null>(null);
  /** What the window-level pointer handlers need from the latest render. */
  const latest = useRef<{ orderIds: number[]; setDraft: (ids: number[]) => void }>({ orderIds: [], setDraft: () => {} });

  useEffect(
    () => () => {
      if (savedTimer.current) clearTimeout(savedTimer.current);
      endDrag.current?.(true);
    },
    [],
  );

  // A refetch landed: drop the local layers it now answers for. Done during
  // render (React's "adjust state when a prop changes" pattern) so the screen
  // never paints the stale layer over fresh data. Edits still in flight keep
  // theirs. A draft order survives a refetch (it is unsaved work) unless the
  // server now has that exact order — i.e. the save landed.
  const [seenFetch, setSeenFetch] = useState(fetchedAt);
  if (seenFetch !== fetchedAt) {
    setSeenFetch(fetchedAt);
    const fresh = items.map((i) => i.id);
    if (localOrder && sameIds(arrange(localOrder, fresh), fresh)) setLocalOrder(null);
    setOrderJustSaved(false);
    setOverrides((o) => Object.fromEntries(Object.entries(o).filter(([id]) => pending[Number(id)])));
    setAdds((a) => a.filter((x) => !x.done));
    setRemoved({});
    setWritten({});
  }

  const flashSaved = (text = t("status.saved")) => {
    setSavedText(text);
    setSaved(true);
    if (savedTimer.current) clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setSaved(false), 1600);
  };

  const byId = new Map(items.map((i) => [i.id, i]));
  const serverIds = items.map((i) => i.id);
  const orderIds = arrange(localOrder, serverIds).filter((id) => !removed[id]);
  const orderDirty = !orderJustSaved && !sameIds(orderIds, serverIds.filter((id) => !removed[id]));
  const cards: Card[] = [
    ...orderIds.map((id) => {
      const it = byId.get(id)!;
      return { id, label: it.label, url: it.url, program: tiedProgram(it), icon: it.icon, iconId: it.iconId, ...(overrides[id] as Override | undefined), pending: !!pending[id], item: it };
    }),
    ...adds,
  ];
  const realCount = orderIds.length;
  const hiddenCount = cards.filter((c) => !c.icon).length;

  /* --- ordering ------------------------------------------------------------ */

  /** Rearrange the screen only; Save order sends it. */
  const setDraft = (ids: number[]) => {
    setOrderJustSaved(false);
    setLocalOrder(ids);
  };

  /** Save order: the draft on screen goes to WordPress. */
  const saveOrder = async () => {
    if (orderSaving) return;
    // Only the rows whose position changed: reorderMenuItems writes absolute
    // positions one ~1s request at a time, so a one-place move is 2 writes,
    // not the whole menu.
    const ids = orderIds;
    const current = new Map(items.map((i) => [i.id, written[i.id] ?? i.order]));
    const updates = ids.map((id, index) => ({ id, order: index + 1 })).filter((u) => current.get(u.id) !== u.order);
    setError(null);
    if (!updates.length) {
      setLocalOrder(null);
      return;
    }
    setOrderSaving(true);
    const res = await reorderMenuItems(updates);
    setOrderSaving(false);
    if (res.ok) setWritten((w) => ({ ...w, ...Object.fromEntries(updates.map((u) => [u.id, u.order])) }));
    if (!res.ok) {
      // The draft stays on screen: the work isn't lost, and the refetch tells
      // a retry which rows already landed.
      setError(res.error ?? t("programs.orderFailed"));
      onMutated();
      return;
    }
    setOrderJustSaved(true);
    flashSaved(t("programs.orderSaved"));
    onMutated();
  };

  /** Cancel: back to the order WordPress has. */
  const discardOrder = () => {
    setLocalOrder(null);
    setError(null);
  };

  useLayoutEffect(() => {
    latest.current = { orderIds, setDraft };
    dirtyRef.current = orderDirty || orderSaving;
    leaveMsg.current = t("programs.leaveOrder");
  });

  // Leaving with an unsaved order asks first. beforeunload covers tab close,
  // refresh and typed addresses; it never fires on the App Router's in-app
  // navigation, so link clicks are caught here too (as ArticleEditor does).
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    const onClickCapture = (e: MouseEvent) => {
      if (!dirtyRef.current) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]");
      if (!a || a.getAttribute("target") === "_blank" || a.hasAttribute("download")) return;
      if ((a.getAttribute("href") ?? "").startsWith("#")) return;
      if (!window.confirm(leaveMsg.current)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClickCapture, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClickCapture, true);
    };
  }, []);

  /** Move the dragged card to where `targetId` sits. */
  const moveTo = (draggedId: number, targetId: number) => {
    const ids = [...latest.current.orderIds];
    const from = ids.indexOf(draggedId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0 || from === to) return;
    ids.splice(from, 1);
    ids.splice(to, 0, draggedId);
    latest.current.setDraft(ids);
  };

  /** The card whose LAID-OUT box holds the pointer. offsetLeft/Top ignore the
   *  slide transforms, so a card passing under the pointer on its way to its
   *  new place is never taken for a target — that was the back-and-forth
   *  flicker. (Grid cells are equal, so after a move the pointer sits in the
   *  dragged card's own slot and nothing else is hit until it moves on.) */
  const cardUnder = (x: number, y: number, skip: number): number | null => {
    const grid = gridEl.current;
    if (!grid) return null;
    const g = grid.getBoundingClientRect();
    const px = x - g.left - grid.clientLeft;
    const py = y - g.top - grid.clientTop;
    for (const [id, node] of cardEls.current) {
      if (id === skip || id < 0) continue;
      if (px >= node.offsetLeft && px <= node.offsetLeft + node.offsetWidth && py >= node.offsetTop && py <= node.offsetTop + node.offsetHeight) return id;
    }
    return null;
  };

  /** Pointer down on a card: a press that becomes a drag once the pointer has
   *  travelled 5px, and stays a click otherwise. */
  const startPress = (card: Card, e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || e.pointerType === "touch" || card.id < 0 || card.pending || orderSaving) return;
    // No text selection starting under a drag. (It also skips the mouse-
    // focus; the click still opens the drawer, and hover drives the stage.)
    e.preventDefault();
    const r = e.currentTarget.getBoundingClientRect();
    press.current = { id: card.id, sx: e.clientX, sy: e.clientY, offX: e.clientX - r.left, offY: e.clientY - r.top, w: r.width, started: false };

    const onMove = (ev: PointerEvent) => {
      const p = press.current;
      if (!p) return;
      if (!p.started) {
        if (Math.hypot(ev.clientX - p.sx, ev.clientY - p.sy) < 5) return;
        p.started = true;
        dragStart.current = localOrder;
        setDragId(p.id);
        document.body.style.cursor = "grabbing";
        window.getSelection()?.removeAllRanges();
      }
      setGhost({ x: ev.clientX, y: ev.clientY, offX: p.offX, offY: p.offY, w: p.w });
      const target = cardUnder(ev.clientX, ev.clientY, p.id);
      if (target !== null) moveTo(p.id, target);
    };
    const finish = (cancelled: boolean) => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
      endDrag.current = null;
      const p = press.current;
      press.current = null;
      if (!p?.started) return;
      document.body.style.cursor = "";
      suppressClick.current = true;
      setTimeout(() => {
        suppressClick.current = false;
      }, 0);
      setGhost(null);
      setDragId(null);
      if (cancelled) {
        // Back to the order before THIS drag, not past earlier unsaved moves.
        setLocalOrder(dragStart.current);
        return;
      }
      setSettle((s) => ({ id: p.id, n: (s?.n ?? 0) + 1 }));
    };
    const onUp = () => finish(false);
    const onCancel = () => finish(true);
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") finish(true);
    };
    endDrag.current = finish;
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
  };

  // FLIP: after the order changes, every card that moved starts from where it
  // is DRAWN and slides to its new place. A card still mid-slide carries that
  // slide's offset (still applied, relative to its old box) into the new one,
  // so a quick second re-order re-aims it instead of making it jump.
  const orderKey = cards.map((c) => c.id).join(",");
  useLayoutEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = new Set<number>();
    cardEls.current.forEach((el, id) => {
      seen.add(id);
      const now = { x: el.offsetLeft, y: el.offsetTop };
      const prev = lastPos.current.get(id);
      lastPos.current.set(id, now);
      if (!prev || reduce) return;
      let dx = prev.x - now.x;
      let dy = prev.y - now.y;
      const running = slides.current.get(id);
      if (running && running.playState === "running") {
        const t = new DOMMatrixReadOnly(getComputedStyle(el).transform);
        dx += t.m41;
        dy += t.m42;
        running.cancel();
      }
      slides.current.delete(id);
      if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
      const anim = el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }], { duration: 240, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" });
      slides.current.set(id, anim);
      anim.onfinish = () => {
        if (slides.current.get(id) === anim) slides.current.delete(id);
      };
    });
    for (const id of [...lastPos.current.keys()]) if (!seen.has(id)) lastPos.current.delete(id);
  }, [orderKey]);

  // A resize reflows the grid without a reorder: re-measure, don't animate.
  useEffect(() => {
    const onResize = () => cardEls.current.forEach((el, id) => lastPos.current.set(id, { x: el.offsetLeft, y: el.offsetTop }));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // The drop: the card lands slightly big and tilted, dips, and settles.
  useLayoutEffect(() => {
    if (!settle) return;
    const el = cardEls.current.get(settle.id);
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.animate(
      [{ transform: "scale(1.06) rotate(-3deg)" }, { transform: "scale(0.97) rotate(0deg)", offset: 0.6 }, { transform: "scale(1)" }],
      { duration: 380, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" },
    );
  }, [settle]);

  /* --- saving the drawer ----------------------------------------------------- */

  const saveEdit = async (card: Card, draft: Draft) => {
    const it = card.item!;
    const label = draft.label.trim();
    const program = draft.programId;
    const url = program ? card.url : draft.url.trim();
    const iconId = draft.icon?.id ?? 0;
    const change: Parameters<typeof updateMenuItem>[1] = {};
    if (label !== card.label) change.label = label;
    // A different program, a switch between program and typed link, or a
    // different typed link.
    if (program ? program !== card.program : card.program !== 0 || url !== card.url) change.link = program ? { program } : { url };
    if (iconId !== card.iconId) change.icon = { id: iconId, size: it.imageSize, type: it.imageType, titlePosition: it.titlePosition };

    const index = orderIds.indexOf(card.id);
    const moved = draft.position - 1 !== index && !orderSaving;
    setDrawer(null);

    if (moved) {
      // Into the draft like a drag: the bar's Save order sends it.
      const ids = orderIds.filter((id) => id !== card.id);
      ids.splice(Math.max(0, Math.min(ids.length, draft.position - 1)), 0, card.id);
      setDraft(ids);
    }
    if (!Object.keys(change).length) return;

    setOverrides((o) => ({ ...o, [card.id]: { label, url, program, icon: draft.icon?.url ?? "", iconId } }));
    setPending((p) => ({ ...p, [card.id]: true }));
    const res = await updateMenuItem(card.id, change);
    setPending((p) => without(p, card.id));
    if (!res.ok) {
      setOverrides((o) => without(o, card.id));
      setDrawer({ id: card.id, draft, error: res.error ?? t("programs.itemSaveFailed") });
      return;
    }
    flashSaved();
    onMutated();
  };

  const saveNew = async (draft: Draft) => {
    if (!menu) return;
    const label = draft.label.trim();
    const program = draft.programId;
    const url = program ? "" : draft.url.trim();
    const link: MenuLink = program ? { program } : { url };
    // The end of the menu = past the HIGHEST number in it, not count + 1: a
    // removal leaves a gap (WordPress renumbers nothing), so the last item can
    // hold a number above the count and count + 1 sorted the new item in front
    // of it (owner, 2026-11-17). Adds whose re-read hasn't landed yet count too.
    const endOrder = Math.max(realCount, ...items.map((i) => written[i.id] ?? i.order)) + adds.length + 1;
    tempSeq.current += 1;
    const tempId = -tempSeq.current;
    setDrawer(null);
    setAdds((a) => [...a, { id: tempId, label, url, program, icon: draft.icon?.url ?? "", iconId: draft.icon?.id ?? 0, pending: true, item: null, done: false }]);

    // Position = the end of the menu (endOrder above); without one WordPress
    // puts a new item FIRST (see addMenuItem).
    const res = await addMenuItem(menu.id, label, link, endOrder);
    if (!res.ok || !res.id) {
      setAdds((a) => a.filter((x) => x.id !== tempId));
      setDrawer({ id: "new", draft, error: res.error ?? t("programs.itemAddFailed") });
      return;
    }
    if (draft.icon) {
      const iconRes = await updateMenuItem(res.id, { icon: { id: draft.icon.id } });
      if (!iconRes.ok) setError(t("programs.iconNotSaved", { label, error: iconRes.error ?? t("programs.wpRefused") }));
    }
    setAdds((a) => a.map((x) => (x.id === tempId ? { ...x, done: true } : x)));
    flashSaved();
    onMutated();
  };

  const doRemove = async (card: Card) => {
    if (delBusy) return;
    setDelBusy(true);
    setDelError(null);
    const res = await deleteMenuItem(card.id);
    setDelBusy(false);
    if (!res.ok) {
      setDelError(t("programs.nothingChanged", { error: res.error ?? t("programs.itemRemoveFailed") }));
      return;
    }
    setRemoved((r) => ({ ...r, [card.id]: true }));
    setDrawer(null);
    flashSaved();
    onMutated();
  };

  /* --- render ---------------------------------------------------------------- */

  const drawerCard = drawer && drawer.id !== "new" ? (cards.find((c) => c.id === drawer.id) ?? null) : null;

  return (
    <div>
      <PageHeader
        inlineSub
        title={t("programs.menusTitle")}
        // ONE line, like the Programs header (owner, 2026-11-10): a two-line
        // subtitle made this header taller, so the Programs | Menus switch
        // jumped when moving between the two tabs. The "both sites" note is
        // on the strip's own line below.
        sub={t("programs.menusSub")}
        actions={
          <>
            <ProgramsTabs />
            <RefreshButton fetchedAt={fetchedAt} refreshing={refreshing} onRefresh={onRefresh} />
          </>
        }
      />

      {!loading && !loadError && menu && cards.some((c) => c.icon) ? (
        <Stage
          cards={cards}
          draft={orderDirty || orderSaving}
          focusId={dragId ?? hoverId}
          onHover={setHoverId}
          onOpen={(id) => setDrawer({ id })}
        />
      ) : null}

      <Surface className={css({ padding: "20px" })}>
        <GroupHeading title={t("programs.strip")} count={loading ? undefined : t(realCount === 1 ? "programs.itemsOne" : "programs.itemsMany", { count: realCount })} />
        <div className={css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", margin: "8px 0 16px", fontSize: "13px", lineHeight: 1.5 })} style={{ color: ac.muted }}>
          <span>
            {t("programs.stripHelp")}
            {hiddenCount > 0 ? ` ${t(hiddenCount === 1 ? "programs.hiddenOne" : "programs.hiddenMany", { count: hiddenCount })}` : ""}
          </span>
          {/* On the line of the list it adds to, like New article (owner,
              2026-11-10; it sat in the page header next to the switch). */}
          <Button variant="primary" icon="plus" disabled={!menu} onClick={() => setDrawer({ id: "new" })} className={css({ marginLeft: "auto" })}>
            {t("programs.addItem")}
          </Button>
        </div>

        {error ? (
          <p role="alert" className={css({ margin: "0 0 16px", padding: "10px 14px", borderRadius: "12px", fontSize: "13px", lineHeight: 1.5 })} style={{ color: ac.danger, background: ac.dangerTint }}>
            {error}
          </p>
        ) : null}

        {loading && !loadError ? (
          <div className={gridClass}>
            {Array.from({ length: 12 }, (_, i) => (
              <div key={i} className={css({ display: "grid", gap: "8px", padding: "8px", borderRadius: "14px" })} style={{ boxShadow: ac.shadowField }}>
                <Bar w="100%" h={96} r={10} />
                <Bar w="70%" h={14} />
                <Bar w="50%" h={11} />
              </div>
            ))}
            <SkeletonKeyframes />
          </div>
        ) : loadError ? (
          <EmptyState icon="x" title={t("programs.menuLoadFailed")} body={t("programs.wpNoAnswer")} />
        ) : !menu ? (
          <EmptyState icon="list" title={t("programs.menuNotFound")} body={t("programs.menuNotFoundBody")} />
        ) : cards.length === 0 ? (
          <EmptyState
            icon="list"
            title={t("programs.menuEmpty")}
            body={t("programs.menuEmptyBody")}
            action={
              <Button variant="primary" icon="plus" onClick={() => setDrawer({ id: "new" })}>
                {t("programs.addItem")}
              </Button>
            }
          />
        ) : (
          // position: relative makes the grid the cards' offsetParent, which
          // is what the FLIP slide measures against.
          <div ref={gridEl} className={cx(gridClass, css({ position: "relative" }))}>
            {cards.map((c, i) => (
              <ItemCard
                key={c.id}
                nodeRef={(el) => {
                  if (el) cardEls.current.set(c.id, el);
                  else cardEls.current.delete(c.id);
                }}
                card={c}
                position={i + 1}
                movable={c.id > 0 && !c.pending && !orderSaving}
                slot={dragId === c.id}
                highlighted={dragId === null && hoverId === c.id}
                onOpen={() => {
                  if (suppressClick.current) return;
                  if (c.id > 0 && !c.pending) setDrawer({ id: c.id });
                }}
                onPress={(e) => startPress(c, e)}
                onHover={(on) => setHoverId((h) => (on ? c.id : h === c.id ? null : h))}
              />
            ))}
          </div>
        )}
      </Surface>

      {/* Outside the Surface on purpose: its overflow:hidden would make it the
          sticky box, pinning the bar 16px inside its padding (over the cards)
          and never to the window. */}
      {orderDirty || orderSaving ? <OrderBar saving={orderSaving} onSave={() => void saveOrder()} onCancel={discardOrder} /> : null}

      {drawer && (drawer.id === "new" || drawerCard) ? (
        <ItemDialog
          key={String(drawer.id)}
          card={drawerCard}
          position={drawerCard ? orderIds.indexOf(drawerCard.id) + 1 : realCount + 1}
          count={realCount}
          orderLocked={orderSaving}
          initial={drawer.draft}
          initialError={drawer.error}
          removing={delBusy}
          onClose={() => setDrawer(null)}
          onSave={(draft) => void (drawerCard ? saveEdit(drawerCard, draft) : saveNew(draft))}
          onRemove={() => {
            if (drawerCard) void doRemove(drawerCard);
          }}
        />
      ) : null}


      {ghost && dragId !== null ? <DragGhost ghost={ghost} card={cards.find((c) => c.id === dragId) ?? null} position={orderIds.indexOf(dragId) + 1} /> : null}

      {delError ? <Toast onDismiss={() => setDelError(null)}>{delError}</Toast> : null}
      <SavedPill visible={saved} text={savedText || t("status.saved")} />
    </div>
  );
}

/** "Not saved yet" + Save order / Cancel. Sticky to the bottom of the window
 *  while the strip runs past it, so the button is in reach wherever the drop
 *  happened; it sits under the strip's card when the whole strip fits. */
function OrderBar({ saving, onSave, onCancel }: { saving: boolean; onSave: () => void; onCancel: () => void }) {
  const t = useT();
  return (
    <div
      role="region"
      aria-label={t("programs.unsavedOrder")}
      className={css({
        position: "sticky",
        bottom: "16px",
        zIndex: 20,
        marginTop: "16px",
        display: "flex",
        alignItems: "center",
        gap: "12px",
        flexWrap: "wrap",
        padding: "10px 12px 10px 16px",
        borderRadius: "14px",
        boxShadow: "var(--shadows-admin-md)",
      })}
      style={{ background: ac.surface, outline: `1.5px solid ${ac.accent}` }}
    >
      <span className={css({ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13.5px", fontWeight: 500, flex: "1 1 220px", minWidth: 0 })} style={{ color: ac.text }}>
        <span aria-hidden className={css({ width: "8px", height: "8px", borderRadius: "999px", flex: "none" })} style={{ background: ac.accent }} />
        <span role="status">{saving ? t("programs.savingOrder") : t("programs.orderChanged")}</span>
      </span>
      <div className={css({ display: "flex", gap: "8px", marginLeft: "auto" })}>
        <Button disabled={saving} onClick={onCancel}>
          {t("action.cancel")}
        </Button>
        <Button variant="primary" icon="check" disabled={saving} onClick={onSave}>
          {saving ? t("status.saving") : t("programs.saveOrder")}
        </Button>
      </div>
    </div>
  );
}

const gridClass = css({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
  gap: "12px",
});

/* --- the stage ------------------------------------------------------------------ */

/** The site's strip, as the site draws it: the label, then each item that has
 *  an icon, at the 36px rendition WordPress serves the strip. Items without an
 *  icon are absent, exactly as they are on the site. */
function Stage({
  cards,
  draft,
  focusId,
  onHover,
  onOpen,
}: {
  cards: Card[];
  /** The order shown is an unsaved draft, not what the site has. */
  draft: boolean;
  focusId: number | null;
  onHover: (id: number | null) => void;
  onOpen: (id: number) => void;
}) {
  const t = useT();
  const shown = cards.filter((c) => c.icon);
  const focusIndex = focusId === null ? -1 : cards.findIndex((c) => c.id === focusId);
  const focus = focusIndex >= 0 ? cards[focusIndex] : null;
  const label = focus
    ? focus.icon
      ? t("programs.stagePosition", { label: focus.label, n: focusIndex + 1 })
      : t("programs.stageHidden", { label: focus.label })
    : t(shown.length === 1 ? "programs.stageCountOne" : "programs.stageCountMany", { count: shown.length });

  return (
    <section
      aria-label={t("programs.stageAria")}
      className={css({ marginBottom: "16px", padding: "18px 24px 16px", borderRadius: "20px", display: "flex", flexDirection: "column", gap: "12px" })}
      style={{ background: STRIP_BG }}
    >
      <div className={css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "16px", fontSize: "12.5px" })}>
        <span className={css({ fontWeight: 500 })} style={{ color: draft ? "#7cc0ff" : "#a1a1aa" }}>
          {draft ? t("programs.stageDraft") : t("programs.stageLive")}
        </span>
        <span aria-live="polite" className={css({ fontSize: "13px", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 })} style={{ color: "#ffffff" }}>
          {label}
        </span>
      </div>
      <div className={css({ display: "flex", alignItems: "center", gap: "26px", minHeight: "64px", overflowX: "auto", scrollbarWidth: "thin", padding: "0 4px" })}>
        <span className={css({ fontSize: "15px", whiteSpace: "nowrap", flex: "none" })} style={{ color: "#d4d4d8" }}>
          មាតិកាឌីជីថល:
        </span>
        {shown.map((c) => {
          const on = c.id === focusId;
          const dim = focusId !== null && !on;
          return (
            <button
              key={c.id}
              type="button"
              aria-label={t("programs.stageEdit", { label: c.label })}
              title={c.label}
              disabled={c.id < 0 || c.pending}
              onClick={() => onOpen(c.id)}
              onPointerEnter={() => onHover(c.id)}
              onPointerLeave={() => onHover(null)}
              onFocus={() => onHover(c.id)}
              onBlur={() => onHover(null)}
              className={css({
                flex: "none",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: "8px",
                padding: "6px 2px 0",
                border: 0,
                background: "transparent",
                cursor: "pointer",
                borderRadius: "6px",
                transition: "transform token(durations.adminBase) token(easings.adminOut), opacity token(durations.adminBase) ease",
                _disabled: { cursor: "default" },
                _focusVisible: { outline: "2px solid #2f97ff", outlineOffset: "4px" },
              })}
              style={{ opacity: dim ? 0.3 : 1, transform: on ? "scale(1.3) translateY(-2px)" : "none" }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- the strip's own 36px rendition from the CMS CDN */}
              <img src={c.icon} alt="" draggable={false} className={css({ display: "block", height: "36px", width: "auto", maxWidth: "72px", objectFit: "contain" })} />
              <span
                aria-hidden
                className={css({ display: "block", width: "22px", height: "2px", borderRadius: "2px", transition: "background token(durations.adminBase) ease" })}
                style={{ background: on ? "#2f97ff" : "transparent" }}
              />
            </button>
          );
        })}
      </div>
    </section>
  );
}

/* --- one card ------------------------------------------------------------------ */

const cardBase = css({
  display: "flex",
  flexDirection: "column",
  gap: "8px",
  padding: "8px",
  borderRadius: "14px",
  background: "var(--colors-admin-surface)",
  userSelect: "none",
});

function ItemCard({
  nodeRef,
  card,
  position,
  movable,
  slot,
  highlighted,
  onOpen,
  onPress,
  onHover,
}: {
  nodeRef: (el: HTMLDivElement | null) => void;
  card: Card;
  position: number;
  movable: boolean;
  /** This card is being dragged: its place shows as the landing slot. */
  slot: boolean;
  /** Pointed at (here or on the stage). */
  highlighted: boolean;
  onOpen: () => void;
  onPress: (e: ReactPointerEvent<HTMLElement>) => void;
  onHover: (on: boolean) => void;
}) {
  const t = useT();
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onOpen();
    }
  };

  return (
    <div
      ref={nodeRef}
      role="button"
      tabIndex={card.pending ? -1 : 0}
      aria-label={t("programs.cardAria", { label: card.label, n: position })}
      aria-disabled={card.pending || undefined}
      data-movable={movable || undefined}
      onClick={onOpen}
      onKeyDown={onKey}
      onPointerDown={onPress}
      onPointerEnter={() => onHover(true)}
      onPointerLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      className={cx(
        cardBase,
        css({
          cursor: "pointer",
          transition: "box-shadow token(durations.adminFast) ease",
          _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
          "&[data-movable]": { cursor: "grab" },
          "&[aria-disabled=true]": { cursor: "default" },
        }),
      )}
      style={
        slot
          ? { background: ac.accentTint, boxShadow: "none", outline: `2px dashed ${ac.accent}`, outlineOffset: "-2px" }
          : { boxShadow: highlighted ? `0 0 0 2px ${ac.accent}, ${ac.shadowCardHover}` : ac.shadowField, opacity: card.pending ? 0.6 : 1 }
      }
    >
      <div style={{ visibility: slot ? "hidden" : "visible", display: "contents" }}>
        <CardFace card={card} position={position} />
      </div>
    </div>
  );
}

/** What a card shows: the logo on the strip's black, the name, and a status
 *  line only when there is a state to report. No link (owner, 2026-11-06):
 *  it lives in the drawer. */
function CardFace({ card, position }: { card: Card; position: number }) {
  const t = useT();
  return (
    <>
      <div
        className={css({ position: "relative", height: "96px", borderRadius: "10px", display: "grid", placeItems: "center", overflow: "hidden" })}
        style={card.icon ? { background: STRIP_BG } : { background: ac.surfaceSunken, border: `1px dashed ${ac.borderStrong}` }}
      >
        <span
          className={css({ position: "absolute", top: "6px", left: "8px", fontSize: "11.5px", fontWeight: 600, fontVariantNumeric: "tabular-nums" })}
          style={{ color: card.icon ? "rgba(255,255,255,0.6)" : ac.muted }}
        >
          {position}
        </span>
        {card.icon ? (
          <Logo src={card.icon} className={css({ maxWidth: "72%", maxHeight: "60px", objectFit: "contain" })} />
        ) : (
          <span className={css({ fontSize: "12px", textAlign: "center", lineHeight: 1.4, padding: "0 8px" })} style={{ color: ac.muted }}>
            {t("programs.noIcon")}
          </span>
        )}
      </div>
      <div className={css({ minWidth: 0, padding: "0 2px 2px" })}>
        <div className={css({ fontSize: "13.5px", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })} title={card.label} style={{ color: ac.text }}>
          {card.label || t("programs.noName")}
        </div>
        {card.pending || !card.icon ? (
          <div className={css({ fontSize: "12px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })} style={{ color: card.pending ? ac.muted : ac.warn }}>
            {card.pending ? t("status.saving") : t("programs.hiddenOnSite")}
          </div>
        ) : null}
      </div>
    </>
  );
}

/** The card in hand: follows the pointer, lifted and tilted. Fixed to the
 *  window and transparent to the pointer, so hit-testing sees the cards. */
function DragGhost({ ghost, card, position }: { ghost: { x: number; y: number; offX: number; offY: number; w: number }; card: Card | null; position: number }) {
  if (!card) return null;
  return (
    <div
      aria-hidden
      className={cx(
        cardBase,
        css({
          position: "fixed",
          zIndex: 900,
          pointerEvents: "none",
          cursor: "grabbing",
          transform: "rotate(-4deg) scale(1.06)",
          _motionReduce: { transform: "scale(1.03)" },
        }),
      )}
      style={{
        left: ghost.x - ghost.offX,
        top: ghost.y - ghost.offY,
        width: ghost.w,
        boxShadow: `0 0 0 2px ${ac.accent}, 0 24px 48px rgba(0,0,0,0.22), 0 6px 14px rgba(0,0,0,0.12)`,
      }}
    >
      <CardFace card={card} position={position} />
    </div>
  );
}

/** A logo at its original size when that exists, else the rendition given. */
function Logo({ src, className }: { src: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const full = fullSizeUrl(src);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the CMS's own CDN URLs; next/image needs remotePatterns for the S3 host
    <img
      src={failed ? src : full}
      alt=""
      draggable={false}
      onError={() => {
        if (full !== src) setFailed(true);
      }}
      className={cx(css({ display: "block" }), className)}
    />
  );
}

/* --- the edit dialog ---------------------------------------------------------------
 * Centered Dialog, not the right-edge drawer (owner, 2026-11-13). Two columns
 * on a wide screen like New program: the icon on the left, the words on the
 * right, so it fits without scrolling; Remove sits at the footer's left like
 * the episode dialog's Move to trash. One column on a phone. */

function ItemDialog({
  card,
  position,
  count,
  orderLocked,
  initial,
  initialError,
  removing,
  onClose,
  onSave,
  onRemove,
}: {
  /** null = a new item. */
  card: Card | null;
  position: number;
  count: number;
  orderLocked: boolean;
  initial?: Draft;
  initialError?: string;
  /** The remove is running (two-step DeleteButton, 2026-11-12). */
  removing: boolean;
  onClose: () => void;
  onSave: (draft: Draft) => void;
  onRemove: () => void;
}) {
  const t = useT();
  const [label, setLabel] = useState(initial?.label ?? card?.label ?? "");
  const [url, setUrl] = useState(initial?.url ?? card?.url ?? "");
  const [programId, setProgramId] = useState(initial?.programId ?? card?.program ?? 0);
  // New items start on the program picker; an existing typed link stays typed.
  const [linkMode, setLinkMode] = useState<"program" | "url">(
    (initial ? initial.programId : card ? card.program : 1) ? "program" : "url",
  );
  const [programOpen, setProgramOpen] = useState(false);
  const programsQuery = usePrograms();
  const programs = programsQuery.data?.items ?? [];
  const [icon, setIcon] = useState<Draft["icon"]>(initial ? initial.icon : card?.iconId ? { id: card.iconId, url: card.icon } : null);
  const [pos, setPos] = useState(initial?.position ?? position);
  const [picking, setPicking] = useState(false);

  const byProgram = linkMode === "program";
  const valid = label.trim() !== "" && (byProgram ? programId > 0 : url.trim() !== "");
  const linkOk = /^https?:\/\//i.test(url.trim());
  const programPath = programs.find((p) => p.id === programId)?.publicPath;

  /** Picking fills the Name too while it is empty or still the last pick's
   *  title, so a typical add is: icon, program, Add item. */
  const pickProgram = (p: { id: number; title: string }) => {
    const prevTitle = programs.find((x) => x.id === programId)?.title;
    if (!label.trim() || (prevTitle && label.trim() === prevTitle)) setLabel(p.title);
    setProgramId(p.id);
  };

  return (
    <Dialog
      title={card ? t("programs.editItem") : t("programs.newItem")}
      sub={card ? card.label : t("programs.newItemSub")}
      onClose={onClose}
      escapeDisabled={picking || removing || programOpen}
      width={820}
      footer={
        <>
          {card ? (
            <DeleteButton size="sm" label={t("programs.removeFromMenu")} armedLabel={t("programs.clickToRemove")} busyLabel={t("programs.removing")} busy={removing} onConfirm={onRemove} />
          ) : null}
          <span className={css({ marginLeft: "auto", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" })}>
            <Button variant="ghost" onClick={onClose}>
              {t("action.cancel")}
            </Button>
            <Button variant="primary" disabled={!valid} onClick={() => onSave({ label, url, programId: byProgram ? programId : 0, icon, position: pos })}>
              {card ? t("programs.saveItem") : t("programs.addItem")}
            </Button>
          </span>
        </>
      }
    >
      <div className={css({ display: "grid", gap: "18px" })}>
        {initialError ? (
          <p role="alert" className={css({ margin: 0, padding: "10px 14px", borderRadius: "12px", fontSize: "13px", lineHeight: 1.5 })} style={{ color: ac.danger, background: ac.dangerTint }}>
            {initialError}
          </p>
        ) : null}

        <div className={css({ display: "grid", gap: "18px", "@media (min-width: 720px)": { gridTemplateColumns: "300px minmax(0, 1fr)", gap: "24px", alignItems: "start" } })}>
          <div>
            <div className={css({ fontSize: "13px", fontWeight: 500, marginBottom: "6px" })} style={{ color: ac.sub }}>
              {t("programs.icon")}
            </div>
            <button
              type="button"
              onClick={() => setPicking(true)}
              aria-label={icon ? t("programs.changeTheIcon") : t("programs.chooseAnIcon")}
              className={pictureSlotClass}
              style={{ width: "100%", height: 160, background: icon ? STRIP_BG : ac.fill }}
            >
              {icon ? (
                // Wrapped: the slot's own rule would stretch a bare <img> to cover.
                <span className={css({ display: "grid", placeItems: "center", width: "100%", height: "100%" })}>
                  <Logo key={icon.url} src={icon.url} className={css({ maxWidth: "60%", maxHeight: "112px", objectFit: "contain" })} />
                </span>
              ) : (
                <PictureSlotEmpty />
              )}
            </button>
            <div className={css({ display: "flex", alignItems: "center", gap: "8px", marginTop: "8px", flexWrap: "wrap" })}>
              <Button size="sm" icon="media" onClick={() => setPicking(true)}>
                {icon ? t("programs.changeIcon") : t("programs.chooseIcon")}
              </Button>
              {icon ? (
                <Button size="sm" variant="ghost" onClick={() => setIcon(null)}>
                  {t("programs.removeIcon")}
                </Button>
              ) : null}
            </div>
            {!icon ? (
              <p className={css({ margin: "8px 0 0", fontSize: "12.5px", lineHeight: 1.5 })} style={{ color: ac.warn }}>
                {t("programs.noIconWarn")}
              </p>
            ) : null}
          </div>

          {/* The words: name, link, position. */}
          <div className={css({ display: "grid", gap: "18px", minWidth: 0 })}>
            <Field label={t("programs.name")}>
              <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder={t("programs.namePlaceholderEg")} />
            </Field>

            <div>
              <div className={css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", marginBottom: "8px", flexWrap: "wrap" })}>
                <span className={css({ fontSize: "13px", fontWeight: 500 })} style={{ color: ac.sub }}>
                  {t("programs.link")}
                </span>
                <Segmented
                  size="sm"
                  ariaLabel={t("programs.linkTo")}
                  value={linkMode}
                  onChange={setLinkMode}
                  options={[
                    { value: "program", label: t("programs.aProgram") },
                    { value: "url", label: t("programs.typedLink") },
                  ]}
                />
              </div>
              {byProgram ? (
                // No help line under the picker (owner, 2026-11-13).
                <>
                  <div className={css({ display: "flex", gap: "8px", alignItems: "flex-start" })}>
                    <ProgramPicker
                      programs={programs}
                      loading={programsQuery.isPending}
                      error={programsQuery.isError}
                      value={programId}
                      onPick={pickProgram}
                      open={programOpen}
                      onOpenChange={setProgramOpen}
                    />
                    {programPath ? (
                      <a href={programPath} target="_blank" rel="noreferrer" className={buttonClass("secondary", "md", css({ flex: "none", marginTop: "2px" }))}>
                        <Icon name="external" size={16} strokeWidth={2} />
                        {t("programs.open")}
                      </a>
                    ) : null}
                  </div>
                </>
              ) : (
                <>
                  <div className={css({ display: "flex", gap: "8px" })}>
                    <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://education.ams.com.kh/program/…" aria-label={t("programs.link")} />
                    {linkOk ? (
                      <a href={url.trim()} target="_blank" rel="noreferrer" className={buttonClass("secondary", "md", css({ flex: "none" }))}>
                        <Icon name="external" size={16} strokeWidth={2} />
                        {t("programs.open")}
                      </a>
                    ) : null}
                  </div>
                  <p className={css({ margin: "6px 0 0", fontSize: "12.5px", lineHeight: 1.5 })} style={{ color: ac.muted }}>
                    {t("programs.typedLinkHelp")}
                  </p>
                </>
              )}
            </div>

            {card ? (
              <Field label={t("programs.position")} hint={orderLocked ? t("programs.positionWait") : t("programs.positionHint")}>
                <select value={pos} disabled={orderLocked} onChange={(e) => setPos(Number(e.target.value))} className={fieldClass}>
                  {Array.from({ length: count }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {t("programs.nOfTotal", { shown: i + 1, total: count })}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
          </div>
        </div>
      </div>

      {picking ? (
        <MediaPicker
          title={card ? t("programs.iconFor", { label: card.label }) : t("programs.iconForNew")}
          onPick={(m) => {
            setIcon({ id: m.id, url: m.url || m.thumb });
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </Dialog>
  );
}
