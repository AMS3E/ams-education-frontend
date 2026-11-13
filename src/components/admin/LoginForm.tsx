"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { css, cx } from "@/styled-system/css";
import { loginAction } from "@/lib/auth/actions";
import { ac } from "./tokens";
import { Icon, type IconName } from "./icons";
import { BRAND_MARK, SITE_NAME, cornerDotsClass } from "./brand";
import { Surface } from "./ui";
import { fieldBox, fieldInner, fieldLabel } from "./fieldLook";
import { useT } from "./i18n";

/* -------------------------------------------------------------------------- *
 * Sign-in (restyled 2026-11-11 to the outlined field look of the New program
 * dialog): the logo picture + site name on top (a dot pattern fills the
 * corner beside it), bold labels, outlined 50px fields with a leading icon, a
 * show/hide button on the password, a Caps Lock warning, and a full-width
 * 50px primary button. The username field takes focus on load.
 * -------------------------------------------------------------------------- */

const fieldRow = css({ display: "flex", alignItems: "center", height: "50px", overflow: "hidden" });
const leadIcon = css({ display: "grid", placeItems: "center", flex: "none", width: "46px", height: "100%", pointerEvents: "none" });

function LabelledBox({ id, label, icon, children, after }: { id: string; label: string; icon: IconName; children: React.ReactNode; after?: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={cx(fieldLabel, css({ display: "block", marginBottom: "8px" }))}>
        {label}
      </label>
      <div className={cx(fieldBox, fieldRow)}>
        <span aria-hidden className={leadIcon} style={{ color: ac.muted }}>
          <Icon name={icon} size={17} strokeWidth={1.8} />
        </span>
        {children}
      </div>
      {after}
    </div>
  );
}

export default function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, undefined);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const usernameRef = useRef<HTMLInputElement>(null);
  const t = useT();

  // Start in the username box: the page has one job.
  useEffect(() => {
    usernameRef.current?.focus();
  }, []);

  const readCaps = (e: React.KeyboardEvent<HTMLInputElement>) => setCapsLock(e.getModifierState("CapsLock"));

  return (
    <Surface className={css({ position: "relative", width: "100%", borderRadius: "14px" })} style={{ boxShadow: ac.shadowMd }}>
      {/* Decoration (owner's pick "C" off a preview, 2026-11-11): a fine grid
          of plum dots in the top-right corner, fading out toward the middle,
          so the space beside the logo is not bare. Behind the form, never
          clickable; the card's overflow: hidden clips it to the corner. */}
      <div
        aria-hidden
        className={cx(cornerDotsClass, css({ top: 0, right: 0, width: "230px", height: "150px" }))}
      />
      <form action={action} className={css({ position: "relative", padding: "34px 28px 30px", "@media (min-width: 480px)": { padding: "42px 38px 38px" } })}>
        {/* Brand: the real logo picture (the favicon file) as a rounded
            tile, the site's name and what this is beside it (owner's pick
            "B" off a preview, 2026-11-11; a centred version was tried and
            undone the same day). The SVG is 837×779, not square,
            hence object-fit: cover. */}
        <div className={css({ display: "flex", alignItems: "center", gap: "14px", marginBottom: "30px", minWidth: 0 })}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local SVG; next/image adds nothing for a 56px vector */}
          <img
            src={BRAND_MARK}
            alt=""
            width={56}
            height={56}
            className={css({ flex: "none", width: "56px", height: "56px", borderRadius: "15px", objectFit: "cover" })}
            style={{ boxShadow: "0 4px 12px rgba(26, 54, 174, 0.25)" }}
          />
          <div className={css({ minWidth: 0 })}>
            <h1 className={css({ margin: 0, fontSize: "21px", fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.2 })}>{SITE_NAME}</h1>
            <div className={css({ fontSize: "13px", marginTop: "2px" })} style={{ color: ac.muted }}>
              {t("core.login.subtitle")}
            </div>
          </div>
        </div>

        <div className={css({ display: "flex", flexDirection: "column", gap: "18px" })}>
          <LabelledBox id="login-username" label={t("core.login.username")} icon="user">
            <input
              ref={usernameRef}
              id="login-username"
              name="username"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              disabled={pending}
              placeholder={t("core.login.usernamePlaceholder")}
              className={cx(fieldInner, css({ paddingRight: "14px" }))}
            />
          </LabelledBox>

          <LabelledBox
            id="login-password"
            label={t("account.password")}
            icon="lock"
            after={
              capsLock ? (
                <p role="status" className={css({ display: "flex", alignItems: "center", gap: "6px", margin: "6px 0 0", fontSize: "12.5px" })} style={{ color: ac.warn }}>
                  <Icon name="arrowUp" size={13} strokeWidth={2.2} />
                  {t("core.login.capsLock")}
                </p>
              ) : null
            }
          >
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              disabled={pending}
              placeholder={t("core.login.passwordPlaceholder")}
              onKeyDown={readCaps}
              onKeyUp={readCaps}
              onBlur={() => setCapsLock(false)}
              className={fieldInner}
            />
            {/* Show / hide: type="button" so it never submits the form. */}
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? t("core.login.hidePassword") : t("core.login.showPassword")}
              aria-pressed={showPassword}
              title={showPassword ? t("core.login.hidePassword") : t("core.login.showPassword")}
              disabled={pending}
              className={css({
                display: "grid",
                placeItems: "center",
                flex: "none",
                width: "38px",
                height: "38px",
                marginRight: "4px",
                padding: 0,
                border: 0,
                borderRadius: "6px",
                background: "transparent",
                color: "var(--colors-admin-muted)",
                cursor: "pointer",
                transition: "background-color token(durations.adminFast) ease, color token(durations.adminFast) ease",
                _pointerHover: { background: "var(--colors-admin-fill)", color: "var(--colors-admin-text)" },
                _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "1px" },
                _disabled: { opacity: 0.6, cursor: "not-allowed" },
              })}
            >
              <Icon name={showPassword ? "eyeOff" : "eye"} size={18} strokeWidth={1.8} />
            </button>
          </LabelledBox>
        </div>

        {state?.error ? (
          <p
            role="alert"
            className={css({ display: "flex", alignItems: "flex-start", gap: "8px", fontSize: "13px", margin: "18px 0 0", padding: "10px 12px", borderRadius: "10px", lineHeight: 1.5 })}
            style={{ color: ac.danger, background: ac.dangerTint }}
          >
            <Icon name="x" size={15} strokeWidth={2.2} style={{ flex: "none", marginTop: 2 }} />
            {state.error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={pending}
          className={css({
            width: "100%",
            height: "50px",
            marginTop: "28px",
            border: 0,
            borderRadius: "6px",
            fontFamily: "inherit",
            fontSize: "14.5px",
            fontWeight: 600,
            color: "var(--colors-admin-accent-fg)",
            background: "var(--colors-admin-accent)",
            cursor: "pointer",
            transition: "background-color token(durations.adminFast) ease",
            _pointerHover: { background: "var(--colors-admin-accent-hover)" },
            _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
            _disabled: { opacity: 0.7, cursor: "progress" },
          })}
        >
          {pending ? t("core.login.signingIn") : t("account.signIn")}
        </button>
      </form>
    </Surface>
  );
}
