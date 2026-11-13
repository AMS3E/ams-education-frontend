"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { css, cx } from "@/styled-system/css";
import { BRAND_GRADIENT } from "../tokens";
import { Icon } from "../icons";
import { BrandLockup, BrandMark, cornerDotsClass } from "../brand";
import { NAV_GROUPS, navItemOwns, type NavItem } from "../nav";
import ThemeControl from "../ThemeControl";
import LanguageControl from "../LanguageControl";
import { useT } from "../i18n";
import AccountMenu, { type AccountUser } from "../AccountMenu";
import { SlimTip } from "./SlimTip";
import { useIslandSpot } from "./useIslandSpot";
import { SIDEBAR, type Nav } from "./useNav";
import {
  dockStrip,
  fadesInSlim,
  groupLabel,
  headRow,
  headDots,
  island,
  menuHeading,
  navCount,
  navItem,
  navList,
  navPill,
  panel,
  pill,
  separator,
  headControls,
  headButtonSm,
  slimExpandButton,
  slimExpandArrow,
  slimDot,
  slimFoot,
  stripCol,
  stripRow,
  tile,
  tileGlow,
} from "./islandStyles";

/* -------------------------------------------------------------------------- *
 * The admin's only navigation — the AMS Facebook Tool's island
 * (ams-facebook-tool/components/Island.tsx), ported without Base UI the way
 * the e-menu shell did it. Three modes (useNav):
 *
 *   float   a round 48px button with the AMS logo, over the page. Pressing it
 *           stretches it into a 320px panel holding the whole menu; Escape, a
 *           press outside, or picking a page closes it. Drag it and it glides
 *           to the nearest of six spots (useIslandSpot).
 *   pinned  the same panel docked at the left as a 288px sidebar.
 *   slim    the sidebar narrowed to 72px, icons only, names as tooltips.
 *
 * Below 1024px it always floats; below 640px it rests along the bottom.
 * -------------------------------------------------------------------------- */

const CLOSED = { w: 48, h: 48 };
const OPEN_W = 320;

/** Counts per menu item (e.g. stories in review). Nothing feeds this yet —
 *  owner's call 2026-11-05 — but a count shows as a red pill beside the label,
 *  and as a dot on the tile's corner in the slim sidebar. */
export type NavCounts = Partial<Record<string, number>>;

export default function Island({
  nav,
  capabilities,
  user,
  counts = {},
}: {
  nav: Nav;
  capabilities: Record<string, boolean>;
  user: AccountUser;
  counts?: NavCounts;
}) {
  const { docked, slim } = nav;
  const pathname = usePathname();
  const t = useT();

  // Open FOR a page: going anywhere else closes it, with no effect needed.
  const [openFor, setOpenFor] = useState<string | null>(null);
  const open = openFor === pathname;

  const stripRef = useRef<HTMLDivElement>(null);
  const islandRef = useRef<HTMLDivElement>(null);
  const pillRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const navPillRef = useRef<HTMLLIElement>(null);
  const [openSize, setOpenSize] = useState({ w: OPEN_W, h: 320 });
  const spot = useIslandSpot(stripRef, islandRef, docked);

  // The open size follows the content (the menu a user's capabilities allow, a
  // short screen). Only measured while floating: docked, the panel takes the
  // sidebar's size. Set from the observer's callback (it fires once on observe),
  // never synchronously in the effect.
  useLayoutEffect(() => {
    const el = panelRef.current;
    if (!el || docked) return;
    const ro = new ResizeObserver(() => setOpenSize({ w: el.offsetWidth, h: el.offsetHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [docked]);

  const close = useCallback((refocus: boolean) => {
    setOpenFor(null);
    // The circle is hidden while the panel is open; focus it once the close has
    // rendered and it shows again (focusing a hidden button does nothing).
    if (refocus) requestAnimationFrame(() => pillRef.current?.focus({ preventScroll: true }));
  }, []);

  // Opened: focus moves in, and a press anywhere else closes it. Menus opened
  // from the island are portals marked `data-popup`, so presses inside them do
  // not count. Docked, it never closes.
  const floatingOpen = open && !docked;
  useEffect(() => {
    if (!floatingOpen) return;
    panelRef.current?.querySelector<HTMLElement>("button, a")?.focus({ preventScroll: true });
    const onDown = (e: PointerEvent) => {
      const target = e.target as Element | null;
      if (!target || islandRef.current?.contains(target) || target.closest("[data-popup]")) return;
      close(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [floatingOpen, close]);

  // The menu the signed-in user may see: an item drops out without its cap, a
  // group without items disappears.
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !i.cap || capabilities[i.cap] === true) })).filter(
    (g) => g.items.length > 0,
  );
  const activeHref = groups.flatMap((g) => g.items).find((i) => navItemOwns(i, pathname))?.href ?? null;

  // The current page's pill slides to its row. Rows are not evenly spaced (group
  // labels sit between them), so its offset is measured and written to the
  // element directly — a DOM write, not state.
  useLayoutEffect(() => {
    const pillEl = navPillRef.current;
    const list = listRef.current;
    if (!pillEl || !list) return;
    const row = activeHref ? list.querySelector<HTMLElement>(`[data-href="${activeHref}"]`) : null;
    if (row) pillEl.style.transform = `translateY(${row.offsetTop}px)`;
    pillEl.style.opacity = row ? "1" : "0";
  }, [activeHref, groups.length]);

  const row = spot.place[0] as "t" | "b";
  const col = spot.place[1] as "l" | "c" | "r";
  const size = docked ? { w: slim ? SIDEBAR.slim : SIDEBAR.full, h: "calc(100dvh - 32px)" } : open ? openSize : CLOSED;

  const renderItem = (item: NavItem) => {
    const active = item.href === activeHref;
    const count = counts[item.href] ?? 0;
    const label = t(item.labelKey);
    return (
      <li key={item.href} data-href={item.href}>
        <SlimTip label={count > 0 ? `${label} · ${count}` : label} on={slim}>
          <Link
            href={item.href}
            className={navItem}
            aria-current={active ? "page" : undefined}
            aria-label={slim ? label : undefined}
            onClick={() => setOpenFor(null)}
          >
            <span data-tile className={tile}>
              <span aria-hidden className={tileGlow} style={{ background: BRAND_GRADIENT }} />
              <Icon name={item.icon} size={18} strokeWidth={2.1} style={{ position: "relative" }} />
            </span>
            <span className={fadesInSlim}>{label}</span>
            {count > 0 ? (
              <>
                <span className={navCount} aria-label={t("core.shell.waiting", { count })}>
                  {count}
                </span>
                <span className={slimDot} aria-hidden />
              </>
            ) : null}
          </Link>
        </SlimTip>
      </li>
    );
  };

  return (
    <div
      ref={stripRef}
      className={docked ? dockStrip : cx(stripRow[row], stripCol[col])}
      style={{ visibility: spot.ready && nav.ready ? undefined : "hidden" }}
    >
      <div
        ref={islandRef}
        className={island}
        data-open={floatingOpen || undefined}
        data-docked={docked || undefined}
        data-slim={slim || undefined}
        data-animate={nav.animate || undefined}
        data-row={row}
        data-col={col}
        style={{ width: size.w, height: size.h }}
        onKeyDown={(e) => {
          // Only keys pressed in the island itself: its portaled menus handle their own Escape.
          if (e.key === "Escape" && floatingOpen && e.currentTarget.contains(e.target as Node)) close(true);
        }}
      >
        {/* The closed island: one round button showing the AMS letters on the
            card colour (2026-11-10; it showed the full logo picture before).
            It also takes the drag. */}
        <button
          ref={pillRef}
          type="button"
          className={pill}
          aria-label={t("core.shell.openMenu")}
          aria-expanded={floatingOpen}
          aria-controls="island-panel"
          tabIndex={open || docked ? -1 : 0}
          data-dragging={spot.dragging || undefined}
          {...spot.dragHandlers}
          onClick={() => !spot.wasDrag() && setOpenFor(pathname)}
        >
          <BrandMark height={12} className={css({ pointerEvents: "none" })} />
        </button>

        <nav
          id="island-panel"
          ref={panelRef}
          className={panel}
          aria-label={t("nav.menuLabel")}
          style={docked ? undefined : { width: `min(${OPEN_W}px, calc(100vw - 32px))` }}
          inert={!floatingOpen && !docked}
        >
          {/* The logo ("D", 2026-11-10): AMS over "Infotainment", same letter
              height, in the logo's red -> plum, with the sidebar's own buttons
              STACKED to its right. Narrowed to icons there is no room for the
              word, so the top of the rail is the always-visible expand
              button instead, centred on the icon column (12px padding + 24 =
              36px, where every icon circle is centred). */}
          <div
            className={headRow}
            style={slim ? { paddingLeft: 0, justifyContent: "center" } : { minHeight: 52 }}
          >
            {slim ? null : <span aria-hidden data-dots className={cx(cornerDotsClass, headDots)} />}
            {slim ? (
              // The top of the narrow rail is the expand button (slimExpandButton).
              <SlimTip label={t("core.shell.expand")} on>
                <button type="button" className={slimExpandButton} aria-label={t("core.shell.expandSidebar")} onClick={() => nav.setMode("pinned")}>
                  <span aria-hidden className={slimExpandArrow} />
                </button>
              </SlimTip>
            ) : (
              // Caption stays English in both languages (owner, 2026-11-12):
              // it is part of the brand line, not menu text.
              <BrandLockup stacked caption="Admin dashboard" className={css({ flex: 1 })} />
            )}
            {/* One button beside the logo (2026-11-10): the floating menu (phones
                and small tablets only) has Close; the desktop sidebar has
                Narrow. Unpin and "Pin to the side" went with the desktop
                float mode. */}
            {!docked ? (
              <span className={headControls}>
                <button type="button" className={headButtonSm} aria-label={t("core.shell.closeMenu")} title={t("action.close")} onClick={() => close(true)}>
                  <Icon name="x" size={17} strokeWidth={2.2} />
                </button>
              </span>
            ) : null}
            {docked && !slim ? (
              <span className={headControls}>
                <button type="button" className={headButtonSm} aria-label={t("core.shell.narrowToIcons")} title={t("core.shell.narrow")} onClick={() => nav.setMode("slim")}>
                  <Icon name="narrow" size={17} strokeWidth={2.2} />
                </button>
              </span>
            ) : null}
          </div>

          <div className={separator} />

          <div className={menuHeading} aria-hidden>
            {t("nav.menuLabel")}
          </div>

          <ul ref={listRef} className={navList}>
            <li ref={navPillRef} className={navPill} aria-hidden />
            {groups.map((g) => [
              g.title ? (
                <li key={`label-${g.title}`} className={groupLabel} aria-hidden={slim || undefined}>
                  {g.title}
                </li>
              ) : null,
              ...g.items.map(renderItem),
            ])}
          </ul>

          {/* Docked, the theme and the person sit at the foot of the sidebar. */}
          <div className={css({ display: "grid", gap: "12px", "[data-docked] &": { marginTop: "auto" } })}>
            <div className={separator} />
            {slim ? (
              <div className={slimFoot}>
                <ThemeControl vertical />
                <LanguageControl compact />
                <AccountMenu user={user} slim />
              </div>
            ) : (
              <>
                {/* Theme icons and the language share one row (owner's pick
                    "A2", 2026-11-12), one row shorter than before. */}
                <div className={css({ display: "flex", gap: "8px", alignItems: "center" })}>
                  <ThemeControl />
                  <LanguageControl />
                </div>
                <AccountMenu user={user} />
              </>
            )}
          </div>
        </nav>
      </div>
    </div>
  );
}
