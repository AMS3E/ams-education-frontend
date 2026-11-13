import type { Metadata } from "next";
import { Battambang } from "next/font/google";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import "./globals.css";

// Battambang is used for both Khmer and Latin text. It carries the full weight
// range the site uses, and its Latin subset covers English/numbers.
const battambang = Battambang({
  subsets: ["khmer", "latin"],
  weight: ["100", "300", "400", "700", "900"],
  variable: "--font-battambang",
  display: "swap",
});

export const metadata: Metadata = {
  // `metadataBase` is what lets every route below hand Next a relative canonical
  // or og:image and get an absolute URL out. Without it those fields are dropped
  // at build time, which is how articles ended up shipping no og:url at all.
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_NAME,
    // Routes set their bare title; the suffix is applied here, once.
    template: "%s — AMS Education",
  },
  description: SITE_DESCRIPTION,
  // Favicons come from src/app/icon.png + favicon.ico (Next's file convention).
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "km_KH",
    url: "/",
    title: SITE_NAME,
    description: SITE_DESCRIPTION,
  },
  twitter: { card: "summary_large_image" },
};

// Applies the saved theme before first paint to avoid a flash of light theme.
// Three stored modes: "light" (or nothing), "dark", and "system", which follows
// the visitor's OS light/dark setting (2026-11-05; it used to be "auto", a
// clock rule, and a stored "auto" is read as "system"). Must stay in step with
// ThemeToggle and the admin's ThemeControl — all three write `ams-theme`.
const themeInit = `try{var t=localStorage.getItem('ams-theme');if(t==='dark'||((t==='system'||t==='auto')&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.setAttribute('data-theme','dark');}}catch(e){}`;

// The root layout is intentionally thin: it owns only <html>/<body>, the font,
// the theme-init script and global metadata. The public site's chrome (header,
// footer, page background) lives in the (site) route group's layout, and the
// admin tool provides its own chrome under /admin — so neither inherits the
// other's shell, and /admin no longer depends on the public nav API.
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="km"
      suppressHydrationWarning
      className={battambang.variable}
    >
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeInit }} />
        {children}
      </body>
    </html>
  );
}
