import type { Metadata, Viewport } from "next";
import { redirect } from "next/navigation";
import { css, cx } from "@/styled-system/css";
import { ac } from "@/components/admin/tokens";
import { ADMIN_FONT_STACK, adminFont } from "@/components/admin/font";
import LoginForm from "@/components/admin/LoginForm";
import DepartmentCredit from "@/components/admin/DepartmentCredit";
import { checkSessionWithWordPress } from "@/lib/auth/session";
import { adminTitleT } from "@/lib/admin/title";
import { I18nProvider } from "@/components/admin/i18n";
import { getLocale, getT } from "@/lib/i18n/server";
import { messagesFor } from "@/lib/i18n";

// "Sign in - AMS Infotainment Admin", like every admin tab (lib/admin/title.ts);
// it used to inherit the public site's "Sign in — AMS Infotainment".
// In the reader's language (the dashboard language cookie, 2026-11-12).
export async function generateMetadata(): Promise<Metadata> {
  return {
    ...(await adminTitleT("account.signIn")),
    robots: { index: false, follow: false },
  };
}

// THIS PAGE ONLY extends under the iPhone home indicator (`viewport-fit=cover`):
// that is what makes `env(safe-area-inset-bottom)` non-zero, so the frame below
// can step its footer above the indicator. Per-page on purpose — the public
// site's fixed furniture carries no safe-area padding of its own. Width and
// scale restate Next's defaults so the tag stays `width=device-width,
// initial-scale=1` with the one addition.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Top-level route (outside the (site) and /admin shells) so the sign-in screen
// renders on the thin root layout alone — no public nav, no admin sidebar.
//
// Bounce already-signed-in users to /admin here (not in the proxy). The key is
// checked with WordPress itself, not the cached user cookie: a key WordPress
// refuses goes to /login/expired, which deletes the cookies and comes back
// here to the form. Trusting the cache made a dead key loop /login <-> /admin
// (2026-11-14). WordPress unreachable: the form shows and nothing is deleted.
export default async function LoginPage() {
  const state = await checkSessionWithWordPress();
  if (state === "valid") redirect("/admin");
  if (state === "rejected") redirect("/login/expired");
  // This page sits outside the admin layout, so it carries its own language
  // provider: the cookie's choice applies to the sign-in screen too.
  const locale = await getLocale();
  const t = await getT();

  return (
    <I18nProvider locale={locale} messages={messagesFor(locale)}>
    <main
      lang={locale}
      // Same font as the shell behind it — sign-in is part of the tool, and it
      // sits on the thin root layout where Battambang would otherwise win.
      className={cx(
        adminFont.variable,
        css({
          // On a phone `100vh` is the viewport with the address bar HIDDEN, so
          // a footer pinned to its bottom sits one bar-height below the fold
          // until the user scrolls (measured: ~58px in Chrome). The SMALL
          // viewport unit is the bar-showing height — what "visible on first
          // paint" needs. `vh` stays as the fallback for browsers that predate
          // it (2022); Panda cannot repeat a property, hence the @supports.
          minHeight: "100vh",
          "@supports (min-height: 100svh)": { minHeight: "100svh" },
          position: "relative",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          // Bottom edge also clears the iPhone home indicator (the `viewport`
          // export above is what makes the inset non-zero); zero elsewhere.
          padding: "24px 24px calc(24px + env(safe-area-inset-bottom))",
        }),
      )}
      style={{
        background: ac.canvas,
        color: ac.text,
        fontFamily: ADMIN_FONT_STACK,
      }}
    >
      {/* Page decoration (owner's pick "B" off a preview, 2026-11-11): the
          card's plum dots continued across the page, clear at the edges and
          fading out behind the card (an elliptical mask, transparent in the
          middle). Behind everything, never clickable. */}
      <div
        aria-hidden
        className={css({
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          backgroundImage: "radial-gradient(rgba(26, 54, 174, 0.22) 1.6px, transparent 1.8px)",
          backgroundSize: "22px 22px",
          maskImage: "radial-gradient(ellipse 60% 70% at center, transparent 35%, #000 100%)",
          WebkitMaskImage: "radial-gradient(ellipse 60% 70% at center, transparent 35%, #000 100%)",
          _dark: { backgroundImage: "radial-gradient(rgba(123, 140, 240, 0.28) 1.6px, transparent 1.8px)" },
        })}
      />
      {/* The card and its credit line share one column so the credit is exactly
          as wide as the card and reads as its caption, not as page furniture.
          That column is centred in the space left over; the copyright is page
          furniture and sits at the bottom of the viewport. */}
      <div
        className={css({
          position: "relative",
          flex: 1,
          width: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        })}
      >
        <div
          className={css({
            width: "100%",
            maxWidth: "460px",
            display: "flex",
            flexDirection: "column",
            gap: "18px",
          })}
        >
          <LoginForm />
          <DepartmentCredit />
        </div>
      </div>
      {/* Year computed here, on the server, so the footer never ships a stale
          build-time constant. */}
      <p
        className={css({
          fontSize: "12px",
          lineHeight: 1.6,
          textAlign: "center",
          position: "relative",
          margin: 0,
          paddingTop: "24px",
        })}
        style={{ color: ac.muted }}
      >
        {t("core.login.copyright", { year: new Date().getFullYear() })}
      </p>
    </main>
    </I18nProvider>
  );
}
