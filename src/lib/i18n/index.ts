// Dashboard language: English or Khmer, each person's choice (owner, 2026-11-12:
// a toggle beside Light / Dark, English by default). No i18n package: two typed
// phrasebooks (en.ts / km.ts), a cookie, and these few helpers. Pure — safe
// for server and client code alike.

import { en, type MessageKey, type Messages } from "./en";
import { km } from "./km";

export type { MessageKey, Messages };
export type Locale = "en" | "km";

/** The cookie that remembers the choice (a year; read on the server so a page
 *  arrives already in the right language). */
export const LOCALE_COOKIE = "ams_lang";

export function toLocale(v: string | undefined | null): Locale {
  return v === "km" ? "km" : "en";
}

export function messagesFor(locale: Locale): Messages {
  return locale === "km" ? km : en;
}

/** For Intl date/number formatting. km-KH gives Khmer month names with 0-9
 *  digits ("12 វិច្ឆិកា 2026", "1,284,530"), the owner's pick. */
export function intlLocale(locale: Locale): string {
  return locale === "km" ? "km-KH" : "en-GB";
}

/** "Hello {name}" + { name: "Dara" } -> "Hello Dara". Unknown {x} stay as typed. */
export function fill(text: string, vars?: Record<string, string | number>): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

export function translator(messages: Messages): Translate {
  return (key, vars) => fill(messages[key] ?? en[key] ?? key, vars);
}
