import type { Metadata } from "next";
import { css, cx } from "@/styled-system/css";
import { ac } from "@/components/admin/tokens";
import { ADMIN_FONT_STACK, adminFont } from "@/components/admin/font";
import AdminShell from "@/components/admin/shell/AdminShell";
import QueryProvider from "@/components/admin/QueryProvider";
import { I18nProvider } from "@/components/admin/i18n";
import { getLocale, getT } from "@/lib/i18n/server";
import { messagesFor, type Translate } from "@/lib/i18n";
import { requireSession, type SessionUser } from "@/lib/auth/session";
import { roleLabel } from "@/lib/admin/role-label";
import { ADMIN_TITLE } from "@/lib/admin/title";
// Thin, quiet scrollbars on every admin page, the page scrollbar included.
import "./quiet-scrollbars.css";
// The admin's larger text, for everyone (admin-text.css).
import "./admin-text.css";

export const metadata: Metadata = {
  // Each page sets "Page - AMS Infotainment Admin" (lib/admin/title.ts); this
  // is the fallback for any admin route that does not.
  title: { absolute: ADMIN_TITLE },
  // The tool is internal; keep it out of search results regardless of auth.
  robots: { index: false, follow: false },
};

/** First+last initial (or first two chars for a single-token name). */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function toSidebarUser(user: SessionUser, t: Translate) {
  return { name: user.name, initials: initialsOf(user.name), roleLabel: roleLabel(user.roles, t), isAdministrator: user.roles.includes("administrator") };
}

// The admin tool's own shell. It sits directly under the thin root layout, so it
// shares nothing with the public site's chrome — its own sidebar + canvas, and
// no dependency on the public nav API. The island menu on the gray ground —
// pinned, slim or floating — with the page beside or under it (2026-11-05).
//
// requireSession() is the app-level gate (redirects to /login when there's no
// valid session), belt-and-suspenders with proxy.ts. It is NOT the security
// boundary — layouts don't re-render on client navigation, so an expired session
// surfaces on the next WordPress call (a 401), where the API layer forces a fresh
// login. WordPress enforces every capability regardless.
export default async function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { user } = await requireSession();
  // The reader's language (cookie, English by default). Only that phrasebook
  // goes to the browser.
  const locale = await getLocale();
  const t = await getT();

  return (
    <QueryProvider>
      <I18nProvider locale={locale} messages={messagesFor(locale)}>
      <div
        // data-admin-root: what quiet-scrollbars.css keys on (html:has(...)).
        data-admin-root
        // lang: screen readers and Khmer-specific styling ([lang=km] &).
        lang={locale}
        // adminFont.variable declares --font-admin on this subtree only; the
        // stack then puts it ahead of the site-wide Battambang, which stays on
        // as the Khmer fallback. The public site never sees either.
        className={cx(
          adminFont.variable,
          css({ minHeight: "100vh", fontSize: "14px", lineHeight: 1.5, fontSmoothing: "antialiased" }),
        )}
        style={{ background: ac.canvas, color: ac.text, fontFamily: ADMIN_FONT_STACK }}
      >
        {/* The island menu (pinned sidebar / slim / floating button) and the
            page beside it — see shell/AdminShell.tsx. */}
        <AdminShell capabilities={user.capabilities} user={toSidebarUser(user, t)}>
          {children}
        </AdminShell>
      </div>
      </I18nProvider>
    </QueryProvider>
  );
}
