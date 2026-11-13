// Server side of the dashboard language: read the cookie, hand out `t`.
import { cookies } from "next/headers";
import { LOCALE_COOKIE, messagesFor, toLocale, translator, type Locale, type Translate } from "./index";

export async function getLocale(): Promise<Locale> {
  return toLocale((await cookies()).get(LOCALE_COOKIE)?.value);
}

/** `t` for a server component or server action, in the reader's language. */
export async function getT(): Promise<Translate> {
  return translator(messagesFor(await getLocale()));
}
