"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "@tanstack/react-query";
import { css, cx } from "@/styled-system/css";
import { ac, motion } from "./tokens";
import { Icon } from "./icons";
import { ADMIN_FONT_STACK, adminFont } from "./font";
import { fadesInSlim } from "./shell/islandStyles";
import { SlimTip } from "./shell/SlimTip";
import { logoutAction } from "@/lib/auth/actions";
import { fetchMyChip } from "@/lib/admin/screen-actions";
import { useI18n } from "./i18n";

export interface AccountUser {
  name: string;
  initials: string;
  roleLabel: string;
  /** Holds the WordPress Administrator ROLE. Docs is gated on this, not on
   *  manage_options, which this site also gives Editors, Authors and
   *  Contributors (2026-09 audit). */
  isAdministrator: boolean;
}

/** What the chip fetches after paint: the picture and the live role label.
 *  `null` in either slot means "use the fallback" — initials, or the role the
 *  session cookie recorded at login. */
export interface ChipData {
  url: string | null;
  roleLabel: string | null;
}

/** Query key shared with ProfileView, which pushes the new picture URL into
 *  the cache when it changes — that's what updates this chip without a reload. */
export const MY_CHIP_QUERY_KEY = ["my-chip"] as const;

/** Identity and sign-out, at the foot of the island (sidebar or open panel).
 *
 *  The MENU IS A PORTAL into <body> (marked `data-popup`, so the floating
 *  island does not count a press in it as "outside"): the island is a rounded,
 *  overflow-hidden card, and a menu laid out inside it would be clipped. It
 *  opens UPWARD from the row, or to the RIGHT of the avatar in the slim
 *  sidebar, measured on the click that opens it.
 *
 *  `slim`: only the avatar shows (the words fade as the island narrows), with
 *  the name as a tooltip. */
export default function AccountMenu({ user, slim = false }: { user: AccountUser; slim?: boolean }) {
  const [box, setBox] = useState<{ left: number; bottom: number; width: number } | null>(null);
  const open = box !== null;
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const { t, locale } = useI18n();

  // The layout's session cookie carries no avatar and only the login-time role
  // (it's written once at login), so both are fetched client-side after paint.
  // staleTime Infinity: the chip mounts once per hard load, and the only thing
  // that changes the answer mid-session is the profile screen — which updates
  // this cache directly.
  const { data: chip } = useQuery<ChipData>({
    queryKey: MY_CHIP_QUERY_KEY,
    queryFn: () => fetchMyChip(),
    staleTime: Infinity,
  });

  const toggle = () => {
    if (open) return setBox(null);
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const vh = window.innerHeight;
    setBox(
      slim
        ? { left: r.right + 14, bottom: Math.max(12, vh - r.bottom), width: 220 }
        : { left: r.left, bottom: vh - r.top + 8, width: Math.max(220, r.width) },
    );
  };
  const close = () => setBox(null);

  // Close on a press outside (trigger and menu excepted), Escape, or anything
  // that moves the trigger. All subscriptions — nothing sets state in the body.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (btnRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setBox(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setBox(null);
        btnRef.current?.focus();
      }
    };
    const bail = () => setBox(null);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", bail);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", bail);
    };
  }, [open]);

  const roleLabel = chip?.roleLabel ?? user.roleLabel;

  const trigger = (
    <button
      ref={btnRef}
      type='button'
      onClick={toggle}
      aria-haspopup='menu'
      aria-expanded={open}
      aria-label={slim ? `${user.name}, ${roleLabel}` : undefined}
      // The person: a round avatar on the 36px icon column, name over role, a
      // chevron. The whole row is the menu button.
      className={css({
        display: "flex",
        alignItems: "center",
        gap: "12px",
        width: "100%",
        padding: "6px 6px 6px 10px",
        borderRadius: "12px",
        cursor: "pointer",
        border: 0,
        background: "transparent",
        textAlign: "left",
        fontFamily: "inherit",
        color: "inherit",
        overflow: "hidden",
        transition: "background-color token(durations.adminFast) ease",
        _pointerHover: { background: "var(--colors-admin-fill)" },
        "&[aria-expanded=true]": { background: "var(--colors-admin-fill)" },
        _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
      })}>
      {chip?.url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={chip.url}
          alt=""
          className={css({ width: "28px", height: "28px", borderRadius: "999px", objectFit: "cover", flex: "none" })}
          style={{ background: ac.fillHover }}
        />
      ) : (
        <span
          className={css({ width: "28px", height: "28px", borderRadius: "999px", display: "grid", placeItems: "center", fontSize: "11px", fontWeight: 600, letterSpacing: "0.02em", flex: "none" })}
          style={{ background: ac.fillHover, color: ac.sub }}>
          {user.initials}
        </span>
      )}
      <span className={cx(fadesInSlim, css({ display: "flex", flexDirection: "column", alignItems: "flex-start", lineHeight: 1.3, minWidth: 0, flex: 1 }))}>
        <span className={css({ fontSize: "14px", fontWeight: 500, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" })}>
          {user.name}
        </span>
        <span className={css({ fontSize: "12px" })} style={{ color: ac.muted }}>
          {roleLabel}
        </span>
      </span>
      <span className={cx(fadesInSlim, css({ width: "30px", height: "30px", display: "grid", placeItems: "center", flex: "none" }))} style={{ color: ac.sub }}>
        <Icon
          name='chevronDown'
          size={16}
          strokeWidth={2}
          style={{ transform: open ? "rotate(180deg)" : undefined, transition: `transform ${motion.base} ${motion.out}` }}
        />
      </span>
    </button>
  );

  const itemClass = css({
    display: "flex",
    alignItems: "center",
    gap: "10px",
    width: "100%",
    minHeight: "36px",
    padding: "6px 10px",
    borderRadius: "10px",
    fontSize: "14px",
    textAlign: "left",
    cursor: "pointer",
    border: "none",
    background: "transparent",
    fontFamily: "inherit",
    color: "var(--colors-admin-text)",
    transition: "background-color 120ms ease, color 120ms ease",
    _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-2px" },
  });

  const menu =
    box && typeof document !== "undefined"
      ? createPortal(
          <div
            ref={menuRef}
            role='menu'
            data-popup=''
            lang={locale}
            className={cx(
              adminFont.variable,
              css({
                position: "fixed",
                zIndex: 1000011,
                padding: "6px",
                borderRadius: "16px",
                transformOrigin: "bottom left",
                animation: "adminPopIn 160ms token(easings.adminOut)",
                _motionReduce: { animation: "adminFadeIn 160ms ease" },
              }),
            )}
            style={{ left: box.left, bottom: box.bottom, width: box.width, fontFamily: ADMIN_FONT_STACK, background: ac.surface, boxShadow: ac.shadowMd, color: ac.text }}>
            <Link href='/admin/profile' role='menuitem' onClick={close} className={cx(itemClass, css({ _pointerHover: { background: "var(--colors-admin-fill)" } }))}>
              <Icon name='user' size={16} strokeWidth={2} style={{ color: ac.sub }} />
              {t("core.account.myProfile")}
            </Link>
            {/* The Docs (2026-11-12, was the stats cheat sheet): Administrators
                only, like the page. */}
            {user.isAdministrator ? (
              <Link href='/admin/docs' role='menuitem' onClick={close} className={cx(itemClass, css({ _pointerHover: { background: "var(--colors-admin-fill)" } }))}>
                <Icon name='list' size={16} strokeWidth={2} style={{ color: ac.sub }} />
                {t("core.account.docs")}
              </Link>
            ) : null}
            <div style={{ height: 1, background: ac.rowLine, margin: "4px 0" }} />
            <form action={logoutAction}>
              <button
                type='submit'
                role='menuitem'
                className={cx(itemClass, css({ _pointerHover: { background: "var(--colors-admin-danger-tint)", color: "var(--colors-admin-danger)" } }))}>
                <Icon name='logout' size={16} strokeWidth={2} />
                {t("core.account.logOut")}
              </button>
            </form>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <SlimTip label={`${user.name} · ${roleLabel}`} on={slim && !open}>
        {trigger}
      </SlimTip>
      {menu}
    </>
  );
}
