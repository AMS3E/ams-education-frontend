// The name the dashboard greets you by ("Good afternoon, <name>").
//
// It used to be the display name's first word, which on this site is often a
// TITLE: "លោក ស្វាយ វ៉ាន់ថន | Mr. Svay Vanthan" was greeted as "លោក" (= "Mr.").
// Display names here mix a Khmer and an English half, carry a title, and put
// the family name first (Svay = family, Vanthan = given), so the first word
// would greet people by their surname. Now: the English half when there is
// one (the greeting is English), titles dropped, the rest kept whole.

const TITLES = [
  // Khmer, longest first so លោកស្រី isn't read as លោក + ស្រី.
  "លោកជំទាវ", "លោកស្រី", "ឯកឧត្តម", "អ្នកនាង", "កញ្ញា", "លោក",
  // Latin, with or without the dot.
  "mrs", "mr", "ms", "miss", "mx", "dr", "h.e",
];

function stripTitles(part: string): string {
  let s = part.trim();
  for (let changed = true; changed && s; ) {
    changed = false;
    for (const t of TITLES) {
      const lower = s.toLowerCase();
      if (!lower.startsWith(t)) continue;
      const rest = s.slice(t.length);
      // A whole word only: "Mr. X", "Mr X", "លោក X" (Khmer titles may touch the
      // name with no space, so they need no separator).
      const latin = /[a-z]/.test(t);
      const m = latin ? /^\.?\s+|^\.(?=\S)/.exec(rest) : /^\s*/.exec(rest);
      if (!m || (latin && !m[0])) continue;
      s = rest.slice(m[0].length).trim();
      changed = true;
      break;
    }
  }
  return s;
}

export function greetingName(displayName: string): string {
  const full = displayName.trim();
  if (!full) return "";
  const parts = full.split("|").map((p) => p.trim()).filter(Boolean);
  // Prefer the half written in Latin letters; else the first half.
  const pick = parts.find((p) => /[A-Za-z]/.test(p)) ?? parts[0] ?? full;
  return stripTitles(pick) || pick;
}
