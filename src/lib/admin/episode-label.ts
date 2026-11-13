// Episode labels and season names: pure helpers shared by the server reads
// (program-edit.ts), the episode actions and the client-side episode dialog.
// No server imports here, so a client component can use them.

/** "S2:E14" / "S2:26:E555" / "S01I100" / bare "88": season, then episode.
 *  The season is the number after the S and the episode the LAST number, so
 *  Daily Feed's three-part labels (the middle number is the year) read as
 *  2 / 555, not 2 / 26. A bare number has no season (0). */
export function parseEpisodeLabel(label: string): { season: number; episode: number } {
  const nums = (label.match(/\d+/g) ?? []).map(Number);
  const s = /s\s*0*(\d+)/i.exec(label);
  if (s && nums.length >= 2) return { season: Number(s[1]), episode: nums[nums.length - 1] };
  const bare = /^\s*0*(\d+)\s*$/.exec(label);
  return { season: 0, episode: bare ? Number(bare[1]) : 0 };
}

/** A new label in the shape of an existing one: the season number and the
 *  last number are replaced, anything between is kept ("S2:26:E555" with
 *  2/556 → "S2:26:E556"), zero-padding too. No usable template →
 *  "S{season}:E{episode}". An unchanged episode keeps its label exactly. */
export function buildEpisodeLabel(template: string, season: number, episode: number): string {
  const m = /^(\s*S\s*)(\d+)(\D(?:.*\D)?)(\d+)(\D*)$/i.exec(template.trim());
  if (!m) return `S${season}:E${episode}`;
  return `${m[1]}${String(season).padStart(m[2].length, "0")}${m[3]}${String(episode).padStart(m[4].length, "0")}${m[5]}`;
}

const KHMER_DIGITS: Record<string, string> = { "០": "0", "១": "1", "២": "2", "៣": "3", "៤": "4", "៥": "5", "៦": "6", "៧": "7", "៨": "8", "៩": "9" };

/** The number IN a season name, Arabic or Khmer digits ("រដូវកាលទី ២" → 2);
 *  null when it has none (Daily Feed's month names). Mirrors the plugin's
 *  ams_afa_name_digit, so the label the dashboard writes and the season the
 *  plugin files it under agree. */
export function seasonNameNumber(name: string): number | null {
  const m = /\d+/.exec(name.replace(/[០-៩]/g, (d) => KHMER_DIGITS[d] ?? d));
  return m ? Number(m[0]) : null;
}

/** One season of a show as wp-admin's "Seasons & Episodes" box holds it. */
export interface ShowSeason {
  /** Position in the show's `_seasons` list (what `_tv_show_season_id` means). */
  index: number;
  name: string;
  count: number;
}

/** The number a NEW season gets: one past the highest there is (the number in
 *  each name, else its position). Same rule as the plugin. */
export function nextSeasonNumber(seasons: ShowSeason[]): number {
  return seasons.reduce((top, s) => Math.max(top, seasonNameNumber(s.name) ?? s.index + 1), 0) + 1;
}

/** A season's tab label: its name, or "Season N" when the name is blank. */
export function seasonTitle(s: ShowSeason): string {
  return s.name || `Season ${s.index + 1}`;
}

/** The season the episode dialog picked, sent with the write as `ams_season`
 *  (afa 1.26.0 files the episode there): an existing season (its index, plus
 *  its name so a list re-ordered in wp-admin meanwhile is caught), "new" for a
 *  new season at the end, or null to let the plugin go by the label. */
export type SeasonPick = { index: number; name: string } | "new" | null;
