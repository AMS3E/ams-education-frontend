// Khmer dates, built by hand for the whole admin (owner, 2026-11-13).
//
// Two reasons this does not use Intl "km-KH":
// 1. Some browsers carry no Khmer date data and silently fall back to US
//    English, so Khmer mode showed "Thursday, November 12, 2026".
// 2. The owner's form spells each part out: ថ្ងៃ before the weekday, ទី
//    before the day number, ខែ before the month, ឆ្នាំ before the year:
//    "ថ្ងៃសុក្រ ទី13 ខែវិច្ឆិកា ឆ្នាំ2026".
// Digits stay 0-9 (the admin's numbers are 0-9 everywhere), except where a
// caller asks for Khmer digits (the dashboard greeting).

/** Sunday first. */
export const KM_WEEKDAYS = ["អាទិត្យ", "ចន្ទ", "អង្គារ", "ពុធ", "ព្រហស្បតិ៍", "សុក្រ", "សៅរ៍"];
export const KM_MONTHS = ["មករា", "កុម្ភៈ", "មីនា", "មេសា", "ឧសភា", "មិថុនា", "កក្កដា", "សីហា", "កញ្ញា", "តុលា", "វិច្ឆិកា", "ធ្នូ"];

/** 2026 -> "២០២៦". */
export function kmDigits(n: number | string): string {
  return String(n).replace(/\d/g, (c) => "០១២៣៤៥៦៧៨៩"[Number(c)]);
}

/** 0 (Sunday) -> "ថ្ងៃអាទិត្យ". */
export const kmWeekday = (dow: number): string => `ថ្ងៃ${KM_WEEKDAYS[dow]}`;
/** 13 -> "ទី13". */
export const kmDayNum = (d: number | string): string => `ទី${Number(d)}`;
/** 11 (1-based) -> "ខែវិច្ឆិកា". */
export const kmMonth = (m: number): string => `ខែ${KM_MONTHS[m - 1]}`;
/** 2026 -> "ឆ្នាំ2026". */
export const kmYear = (y: number | string): string => `ឆ្នាំ${y}`;

/** A calendar date as Khmer words. `weekday` and `year` are opt-in, so each
 *  screen keeps the parts its English form shows.
 *  kmDate(2026, 11, 13, { weekday: true, year: true })
 *    -> "ថ្ងៃសុក្រ ទី13 ខែវិច្ឆិកា ឆ្នាំ2026" */
export function kmDate(
  y: number,
  m: number,
  d: number,
  opts: { weekday?: boolean; year?: boolean; khmerDigits?: boolean } = {},
): string {
  const num = (n: number) => (opts.khmerDigits ? kmDigits(n) : String(n));
  const parts: string[] = [];
  if (opts.weekday) parts.push(kmWeekday(new Date(Date.UTC(y, m - 1, d)).getUTCDay()));
  parts.push(`ទី${num(d)}`, kmMonth(m));
  if (opts.year) parts.push(kmYear(num(y)));
  return parts.join(" ");
}

/** "2026-11-13" (anything starting with it) -> [2026, 11, 13], or null. */
export function ymdOf(iso: string): [number, number, number] | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso ?? "");
  return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
}

/** Year and month of an instant on the Phnom Penh clock. */
export function siteYearMonth(at: Date): [number, number] {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Phnom_Penh", year: "numeric", month: "numeric" }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return [get("year"), get("month")];
}
