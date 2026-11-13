"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { css } from "@/styled-system/css";
import { Segmented } from "./ui";
import { useI18n } from "./i18n";
import { LOCALE_COOKIE, type Locale } from "@/lib/i18n";

/* -------------------------------------------------------------------------- *
 * English / ខ្មែរ, in the sidebar foot under Light / Dark / System (owner,
 * 2026-11-12: each person picks, English by default). The choice is a cookie
 * read on the SERVER, so a page arrives already in the right language; a
 * switch writes it and re-renders the current page from the server.
 * -------------------------------------------------------------------------- */

/** Flag + short name (owner's pick "A2", 2026-11-12). The flags are the
 *  flag-icons set's 4x3 SVGs (MIT), in public/flags. The short names are not
 *  translated: each language is named in itself in both phrasebooks. */
const FLAG: Record<Locale, { src: string; short: string }> = {
  en: { src: "/flags/gb.svg", short: "EN" },
  km: { src: "/flags/kh.svg", short: "ខ្មែរ" },
};

const flagClass = css({
  width: "16px",
  height: "12px",
  borderRadius: "3px",
  objectFit: "cover",
  flex: "none",
  // A hairline so the white in either flag keeps its edge on a white pill.
  boxShadow: "0 0 0 1px rgba(0,0,0,0.12)",
  transition: "opacity token(durations.adminFast) ease, filter token(durations.adminFast) ease",
  // The flag of the language NOT in use is quieter until pointed at.
  "button[aria-pressed=false] &": { opacity: 0.6, filter: "saturate(0.6)" },
  "button[aria-pressed=false]:hover &": { opacity: 1, filter: "none" },
});

function FlagLabel({ locale }: { locale: Locale }) {
  return (
    <span className={css({ display: "inline-flex", alignItems: "center", gap: "5px" })}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a local 20px SVG; next/image adds nothing */}
      <img src={FLAG[locale].src} alt="" aria-hidden className={flagClass} />
      {FLAG[locale].short}
    </span>
  );
}

function writeLocale(l: Locale) {
  const secure = typeof location !== "undefined" && location.protocol === "https:" ? "; secure" : "";
  document.cookie = `${LOCALE_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax${secure}`;
}

export default function LanguageControl({ compact = false }: { compact?: boolean }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const pick = (l: Locale) => {
    if (l === locale) return;
    writeLocale(l);
    startTransition(() => router.refresh());
  };

  // The slim (72px) rail: one small button that switches to the other language.
  if (compact) {
    const next: Locale = locale === "km" ? "en" : "km";
    return (
      <button
        type="button"
        onClick={() => pick(next)}
        disabled={pending}
        aria-label={`${t("lang.label")}: ${t(locale === "km" ? "lang.km" : "lang.en")}`}
        title={`${t("lang.label")}: ${t(locale === "km" ? "lang.km" : "lang.en")}`}
        className={css({
          width: "36px",
          height: "28px",
          borderRadius: "999px",
          border: 0,
          cursor: "pointer",
          fontFamily: "inherit",
          fontSize: "11.5px",
          fontWeight: 600,
          background: "var(--colors-admin-fill)",
          color: "var(--colors-admin-text)",
          _pointerHover: { background: "var(--colors-admin-fill-hover)" },
          _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
          _disabled: { opacity: 0.6, cursor: "progress" },
        })}
      >
        {locale === "km" ? "ខ្មែរ" : "EN"}
      </button>
    );
  }

  return (
    <div style={{ opacity: pending ? 0.6 : 1, flex: 1, minWidth: 0 }}>
      <Segmented<Locale>
        value={locale}
        stretch
        dense
        ariaLabel={t("lang.label")}
        onChange={pick}
        options={[
          { value: "en", label: <FlagLabel locale="en" />, title: t("lang.en") },
          { value: "km", label: <FlagLabel locale="km" />, title: t("lang.km") },
        ]}
      />
    </div>
  );
}
