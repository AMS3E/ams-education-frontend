"use client";

import type { CSSProperties, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { css } from "@/styled-system/css";
import type { AccountUser } from "../AccountMenu";
import Island from "./Island";
import { CapabilitiesProvider } from "./capabilities";
import { SIDEBAR, useNav } from "./useNav";

/** The ARTICLE editor gets no top padding: its bars stick to the top of the
 *  window and carry their own 16px of grey above them (so content never shows
 *  through that gap), and its columns are sized against the viewport height.
 *  Since 2026-11-10 it does get the 16px side gutter, so it floats beside the
 *  sidebar card like every other page instead of butting into it.
 *  (The program pages used to as well; since the 2026-11-05 redesign they are
 *  ordinary pages with a PageHeader.) */
function isEditor(pathname: string): boolean {
  const m = /^\/admin\/articles\/([^/]+)/.exec(pathname);
  return !!m && m[1] !== "categories" && m[1] !== "tags";
}

/*
 * The frame around every admin screen: the island menu, and the page at full
 * width beside it (the AMS Facebook Tool's / e-menu's DashboardShell).
 * Floating, the island sits over the page and the page keeps no room for it.
 * Docked, the page moves over by the sidebar's width plus its 16px edge, in
 * step with the sidebar (same duration and curve), so the two read as one move.
 */
const shell = css({
  minHeight: "100dvh",
  display: "flex",
  flexDirection: "column",
  paddingLeft: "var(--nav-space)",
  "@media print": { paddingLeft: 0 },
  "&[data-animate]": { _motionSafe: { transition: "padding-left token(durations.adminPanel) token(easings.adminDrawer)" } },
});

// The page: 16px from the top in every mode (level with the sidebar card's top),
// 16 / 24 / 32px at the sides by width. On a phone the island rests along the
// bottom, so the page leaves room to scroll past it.
const page = css({
  flex: 1,
  width: "100%",
  minWidth: 0,
  paddingTop: "16px",
  paddingInline: "16px",
  paddingBottom: "88px",
  "@media (min-width: 640px)": { paddingBottom: "32px" },
  "@media (min-width: 768px)": { paddingInline: "24px" },
  "@media (min-width: 1280px)": { paddingInline: "32px" },
  // Page change motion (owner, 2026-11-10): what is new on the page fades in
  // with a slight rise, while the header (title, Refresh, the section switch
  // with its gliding pill) stays put. CSS animations run when an element is
  // INSERTED, and a navigation inserts the new screen, so this needs no
  // router hook (a template.tsx would also make loading.tsx flash on every
  // click). Under a PageHeader: its siblings; a screen without one (and the
  // loading skeleton): the whole screen. Not on the editor (`bleed`): a
  // transform there would unpin its fixed bars for the length of the fade.
  "& [data-page-header] ~ *": {
    animation: "adminPageIn 260ms token(easings.adminOut) backwards",
    _motionReduce: { animation: "none" },
  },
  "& > :not(:has([data-page-header]))": {
    animation: "adminPageIn 260ms token(easings.adminOut) backwards",
    _motionReduce: { animation: "none" },
  },
});

const bleed = css({
  flex: 1,
  width: "100%",
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  paddingInline: "16px",
  paddingBottom: "88px",
  "@media (min-width: 640px)": { paddingBottom: "16px" },
});

export default function AdminShell({
  capabilities,
  user,
  children,
}: {
  capabilities: Record<string, boolean>;
  user: AccountUser;
  children: ReactNode;
}) {
  const nav = useNav();
  const pathname = usePathname();
  const space = nav.docked ? SIDEBAR.edge + (nav.slim ? SIDEBAR.slim : SIDEBAR.full) : 0;

  return (
    <CapabilitiesProvider value={capabilities}>
      <div className={shell} data-animate={nav.animate || undefined} style={{ "--nav-space": `${space}px` } as CSSProperties}>
        <main className={isEditor(pathname) ? bleed : page}>{children}</main>
        <Island nav={nav} capabilities={capabilities} user={user} />
      </div>
    </CapabilitiesProvider>
  );
}
