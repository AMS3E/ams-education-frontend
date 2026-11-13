"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import { en } from "@/lib/i18n/en";
import { intlLocale, translator, type Locale, type Messages, type Translate } from "@/lib/i18n";

/* -------------------------------------------------------------------------- *
 * The dashboard language for client components. The admin layout reads the
 * cookie and passes ONLY the active language's phrasebook down, so the browser
 * never downloads both.
 * -------------------------------------------------------------------------- */

interface I18n {
  locale: Locale;
  t: Translate;
  /** "en-GB" or "km-KH", for Intl date/number formatting. */
  intl: string;
}

const Ctx = createContext<I18n>({ locale: "en", t: translator(en), intl: "en-GB" });

export function I18nProvider({ locale, messages, children }: { locale: Locale; messages: Messages; children: ReactNode }) {
  const value = useMemo(() => ({ locale, t: translator(messages), intl: intlLocale(locale) }), [locale, messages]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** `const { t, locale, intl } = useI18n();` then `t("nav.articles")`. */
export function useI18n(): I18n {
  return useContext(Ctx);
}

/** Shorthand when only `t` is needed. */
export function useT(): Translate {
  return useContext(Ctx).t;
}
