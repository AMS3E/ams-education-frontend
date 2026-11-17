"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { css } from "@/styled-system/css";
import { ac } from "../tokens";
import { Icon } from "../icons";
import { SearchInput } from "../Dropdown";
import { Surface, Button, Field, FormGrid, Input, Select, Textarea, IconButton, EmptyState, SavedPill, Segmented, Badge, PictureButton, PictureLabel, ReplaceStrip, TextButton, pictureSlotClass, PictureSlotEmpty, DeleteButton } from "../ui";
import Lightbox from "../Lightbox";
import ConfirmDialog from "../ConfirmDialog";
import Dialog from "../Dialog";
import MediaPicker from "../MediaPicker";
import { startLegacyRefresh } from "../LegacySiteChip";
import { useProgramEdit } from "./ProgramEditContext";
import { useT } from "../i18n";
import type { Translate } from "@/lib/i18n";
import type { AdminEpisode } from "@/lib/admin/program-edit";
import { buildEpisodeLabel, nextSeasonNumber, seasonNameNumber, type SeasonPick, type ShowSeason } from "@/lib/admin/episode-label";
import { toVideo } from "@/lib/api/video";
import { fullSizeUrl } from "@/lib/admin/image-url";
import { createShowAction, createEpisodeAction, updateEpisodeAction, trashEpisodeAction, loadEpisodeAction, deleteSeasonAction } from "@/lib/admin/program-actions";

/* -------------------------------------------------------------------------- *
 * The program page's Episodes section (2026-11-05: on the program page under
 * the header, like a streaming title page — it used to be its own tab).
 *
 *   Episodes 42                         [Search episodes] [+ New episode]
 *   (Season 3 | Season 2 | Season 1)    ← only when there is more than one
 *   [E14  thumb  27:18] [E13  thumb] [E12  thumb] [E11  thumb] [E10  thumb]
 *    Title, 2 lines       …
 *    S3:E14 · 13.04.2022
 *
 * A CARD GRID since 2026-11-10 (owner's pick from a mockup, "B"; it was one
 * tall row per episode, ~3 to a screen): ~200px cards, 4-5 a row on a
 * laptop, 2 on a phone, straight on the gray ground.
 *
 * One season at a time (the newest first); a search looks through all of
 * them. Long seasons show 40 cards, then "Show more" (daily-feed has 600+).
 * Clicking a card — or New episode — opens the edit dialog.
 *
 * Three states:
 *  1. No episode collection yet (a movie without _khi_tv_show_id): explain +
 *     offer to create it (a DRAFT tv_show + the link meta), behind a confirm.
 *  2. Collection, no episodes: the empty state with "New episode".
 *  3. Collection with episodes: the list above.
 *
 * Seasons are WordPress's own (afa 1.26.0, 2026-11-12): the tabs and the
 * dialog's season picker follow the show's season list in wp-admin's
 * "Seasons & Episodes" box, and the plugin files the episode in the season
 * picked. Daily Feed's 12 seasons are months while its labels only say S1/S2,
 * which is why the labels can't stand in for them. With an older plugin
 * (seasons = null) the tabs fall back to the label's season, as before. Editing stays BLOCKED until the full episode has loaded —
 * saving a half-loaded form would blank the video URL and clear the
 * thumbnail. Episode creation posts a PUBLISHED episode (drafts vanish from
 * every episode surface). New / edited rows show at once ("syncing…") and
 * leave that state by DERIVATION once the server list agrees.
 * -------------------------------------------------------------------------- */

const PAGE = 40;

export default function EpisodesList({
  episodes,
  seasons,
  linked,
  programId,
  programTitle,
}: {
  episodes: AdminEpisode[];
  /** The show's WordPress seasons; null = group by the label (older plugin). */
  seasons: ShowSeason[] | null;
  linked: boolean;
  programId: number;
  programTitle: string;
}) {
  const router = useRouter();
  // The page re-read after the episode collection is made: until it lands the
  // server data still says "no collection", so the card keeps "Creating…" up
  // rather than flashing its button again for a few seconds (owner, 2026-11-17).
  const [reloading, startReload] = useTransition();
  const t = useT();
  const seasonTitle = (s: ShowSeason) => seasonName(s, t);
  // Episode writes only matter to the legacy site when the PROGRAM is live.
  // Default to purging when the context is absent — over-purging is safe.
  const edit = useProgramEdit();
  const programLive = edit?.program ? edit.program.status === "publish" : true;
  const [search, setSearch] = useState("");
  // The picked season; null = the newest one there is.
  const [pickedSeason, setPickedSeason] = useState<number | null>(null);
  const [limit, setLimit] = useState(PAGE);
  // What the dialog holds: an episode, "new", or nothing (closed). The
  // Programs wall's "+ Episode" lands here as ?do=episode (2026-11-11), which
  // opens "New episode" straight away; read on the server render too, so the
  // first paint already has it.
  const params = useSearchParams();
  const pathname = usePathname();
  const askedNew = linked && params.get("do") === "episode";
  // All episodes' "Open" lands here as ?ep=<id> (2026-11-13): that episode's
  // dialog opens straight away.
  const askedEp = Number(params.get("ep")) || 0;
  const askedEpisode = askedEp ? episodes.find((e) => e.id === askedEp) : undefined;
  const [dialog, setDialog] = useState<AdminEpisode | "new" | null>(askedNew ? "new" : (askedEpisode ?? null));
  // Drop ?do= / ?ep= from the address once they have done their job, so a
  // reload or a shared link doesn't open the dialog again.
  useEffect(() => {
    if (params.get("do") === "episode" || params.get("ep")) router.replace(pathname, { scroll: false });
  }, [params, pathname, router]);
  const [overlay, setOverlay] = useState<Record<number, AdminEpisode>>({});
  const [removed, setRemoved] = useState<Record<number, true>>({});
  // Trash is the two-step DeleteButton (2026-11-12): no confirm box; the id
  // of the episode being trashed, while WordPress works.
  const [trashingId, setTrashingId] = useState<number | null>(null);
  // An empty season being deleted (afa 1.28.0).
  const [deletingSeason, setDeletingSeason] = useState(false);
  const [bgError, setBgError] = useState<string | null>(null);
  const [pill, setPill] = useState<string | null>(null);
  const pillTimer = useRef<number | undefined>(undefined);

  const say = (text: string) => {
    window.clearTimeout(pillTimer.current);
    setPill(text);
    pillTimer.current = window.setTimeout(() => setPill(null), 2400);
  };

  const doTrash = async (ep: AdminEpisode) => {
    if (trashingId !== null) return;
    setTrashingId(ep.id);
    setBgError(null);
    const res = await trashEpisodeAction(programId, ep.id);
    setTrashingId(null);
    if (!res.ok) {
      setBgError(`${ep.label || ep.title}: ${t("programs.nothingChanged", { error: res.error ?? t("programs.trashEpFailed") })}`);
      return;
    }
    setRemoved((r) => ({ ...r, [ep.id]: true }));
    setOverlay((o) => {
      if (!o[ep.id]) return o;
      const rest = { ...o };
      delete rest[ep.id];
      return rest;
    });
    if (dialog !== "new" && dialog?.id === ep.id) setDialog(null);
    say(t("programs.epTrashed", { label: ep.label || ep.title }));
    // Clear the legacy site's cached copies — the episode's own page plus its
    // show's and movie's pages (afa 1.17.2 / 1.17.1).
    if (programLive) startLegacyRefresh(ep.id);
    router.refresh(); // the list is server data — re-pull it
  };

  // Overlay rows stand in for (or ahead of) the server list until it agrees,
  // re-sorted season-desc / episode-desc so a new episode lands in its season.
  const isConfirmed = (o: AdminEpisode) => {
    const s = episodes.find((e) => e.id === o.id);
    return !!s && s.title === o.title && s.label === o.label && s.runTime === o.runTime && s.seasonIndex === o.seasonIndex && s.releaseDate === o.releaseDate;
  };
  const pendingRows = Object.values(overlay).filter((o) => !isConfirmed(o) && !removed[o.id]);
  const pendingIds = new Set(pendingRows.map((o) => o.id));
  const all = [...pendingRows, ...episodes.filter((e) => !pendingIds.has(e.id) && !removed[e.id])].sort((a, b) => b.season - a.season || b.episode - a.episode);

  // Which tab an episode belongs to: its WordPress season index (-1 = none),
  // or the label's season when the season list couldn't be read.
  const keyOf = (e: AdminEpisode) => (seasons ? (e.seasonIndex ?? -1) : e.season);
  // Misplaced episodes (owner, 2026-11-12): in no season, or no episode
  // number. Their own tab, last, only when there are any.
  const reasons = new Map<number, string>();
  if (seasons) {
    for (const e of all) {
      const why = misplacedReason(e, t);
      if (why) reasons.set(e.id, why);
    }
  }
  const tabs = seasonTabs(seasons, all, keyOf, t);
  if (reasons.size) tabs.push({ value: MISPLACED, label: t("programs.misplacedTab", { count: reasons.size }) });
  const tabValues = tabs.map((t) => t.value);
  // Default: the season holding the newest episode (by label), else the first tab.
  const newestKey = all.length ? keyOf(all[0]) : null;
  const season =
    pickedSeason !== null && tabValues.includes(pickedSeason)
      ? pickedSeason
      : newestKey !== null && tabValues.includes(newestKey)
        ? newestKey
        : (tabValues[0] ?? 0);
  const q = search.trim().toLowerCase();
  const list = q ? all.filter((e) => e.title.toLowerCase().includes(q) || e.label.toLowerCase().includes(q)) : season === MISPLACED ? all.filter((e) => reasons.has(e.id)) : all.filter((e) => keyOf(e) === season);
  const shown = list.slice(0, limit);
  // The open tab is a WordPress season with nothing in it: it can be deleted
  // (owner, 2026-11-12: leftovers of the old sync on four shows).
  const emptySeason = seasons && !q && list.length === 0 ? (seasons.find((s) => s.index === season) ?? null) : null;

  const doDeleteSeason = async (s: ShowSeason) => {
    if (deletingSeason) return;
    setDeletingSeason(true);
    setBgError(null);
    const res = await deleteSeasonAction(programId, s.index, s.name);
    setDeletingSeason(false);
    if (!res.ok) {
      setBgError(`${seasonTitle(s)}: ${res.error ?? t("programs.seasonDeleteFailed")}`);
      return;
    }
    setPickedSeason(null);
    say(t("programs.seasonDeleted", { name: seasonTitle(s) }));
    // The program and show pages on the legacy site list the seasons.
    if (programLive) startLegacyRefresh(programId);
    router.refresh();
  };

  const header = (
    <div className={css({ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: "16px" })}>
      <h2 className={css({ margin: 0, fontSize: "20px", fontWeight: 600, letterSpacing: "-0.01em", display: "flex", alignItems: "baseline", gap: "10px", "[lang=km] &": { letterSpacing: 0 } })}>
        {t("programs.episodesHeading")}
        {linked ? (
          <span className={css({ fontSize: "14px", fontWeight: 400, fontVariantNumeric: "tabular-nums" })} style={{ color: ac.muted }}>
            {all.length}
          </span>
        ) : null}
      </h2>
      {linked ? (
        <div className={css({ display: "flex", alignItems: "center", gap: "10px", marginLeft: "auto", flexWrap: "wrap" })}>
          {all.length ? (
            <div className={css({ width: "240px", maxWidth: "100%" })}>
              <SearchInput
                placeholder={t("programs.searchEpisodes")}
                value={search}
                onValueChange={(v) => {
                  setSearch(v);
                  setLimit(PAGE);
                }}
              />
            </div>
          ) : null}
          <Button variant="primary" icon="plus" onClick={() => setDialog("new")}>
            {t("action.newEpisode")}
          </Button>
        </div>
      ) : null}
    </div>
  );

  if (!linked) {
    return (
      <section aria-label={t("common.episodes")}>
        {header}
        <CreateShowCard
          programId={programId}
          programTitle={programTitle}
          onCreated={() => startReload(() => router.refresh())}
          reloading={reloading}
        />
      </section>
    );
  }

  return (
    <section aria-label={t("common.episodes")}>
      {header}

      {bgError ? (
        <div role="alert" className={css({ display: "flex", alignItems: "center", gap: "10px", marginBottom: "14px", padding: "10px 14px", borderRadius: "12px", fontSize: "13.5px" })} style={{ color: ac.danger, background: ac.dangerTint }}>
          <span className={css({ flex: 1 })}>{bgError}</span>
          <IconButton name="x" label={t("programs.dismiss")} size="sm" onClick={() => setBgError(null)} />
        </div>
      ) : null}

      {/* The season switch, above the list it controls. Hidden while a search
          runs (results come from every season) and for one-season shows. */}
      {!q && tabs.length > 1 ? (
        <div className={css({ marginBottom: "14px" })}>
          <Segmented
            ariaLabel={t("common.season")}
            value={season}
            onChange={(s) => {
              setPickedSeason(s);
              setLimit(PAGE);
            }}
            options={tabs}
          />
        </div>
      ) : null}

      {list.length === 0 ? (
        <Surface>
          <EmptyState
            icon="programs"
            title={emptySeason ? (all.length === 0 ? t("programs.noEpisodesYet") : t("programs.noEpisodesIn", { season: seasonTitle(emptySeason) })) : all.length === 0 ? t("programs.noEpisodesYet") : t("programs.noEpisodesMatch")}
            body={
              emptySeason
                ? t("programs.emptySeasonBody")
                : all.length === 0
                  ? t("programs.firstEpisodeBody")
                  : t("programs.trySearch")
            }
            action={
              emptySeason ? (
                <span className={css({ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" })}>
                  <Button variant="primary" icon="plus" onClick={() => setDialog("new")} disabled={deletingSeason}>
                    {t("action.newEpisode")}
                  </Button>
                  <DeleteButton
                    label={t("programs.deleteSeason")}
                    armedLabel={t("programs.clickToDeleteSeason", { season: seasonTitle(emptySeason) })}
                    busyLabel={t("programs.deleting")}
                    busy={deletingSeason}
                    onConfirm={() => void doDeleteSeason(emptySeason)}
                  />
                </span>
              ) : all.length ? (
                <Button onClick={() => setSearch("")}>{t("programs.clearSearch")}</Button>
              ) : (
                <Button variant="primary" icon="plus" onClick={() => setDialog("new")}>
                  {t("action.newEpisode")}
                </Button>
              )
            }
          />
        </Surface>
      ) : (
        <div>
          {q ? (
            <div className={css({ marginBottom: "12px", fontSize: "13px" })} style={{ color: ac.muted }}>
              {t("programs.searchResults", { shown: list.length, total: all.length })}
            </div>
          ) : null}
          <div className={episodeGrid}>
          {shown.map((ep) => (
            <EpisodeCard
              key={ep.id}
              ep={ep}
              selected={dialog !== "new" && dialog?.id === ep.id}
              syncing={pendingIds.has(ep.id)}
              note={season === MISPLACED && !q ? reasons.get(ep.id) : undefined}
              dim={trashingId === ep.id}
              trashing={trashingId === ep.id}
              onOpen={() => setDialog(ep)}
              onTrash={() => void doTrash(ep)}
            />
          ))}
          </div>
          {list.length > shown.length ? (
            <div className={css({ paddingTop: "20px", display: "flex", justifyContent: "center" })}>
              <Button onClick={() => setLimit((l) => l + PAGE)}>
                {t("programs.showMoreLeft", { count: list.length - shown.length })}
              </Button>
            </div>
          ) : null}
        </div>
      )}

      {dialog ? (
        <EpisodeDialog
          key={dialog === "new" ? "new" : `edit-${dialog.id}`}
          programId={programId}
          episodes={all}
          seasons={seasons}
          currentSeason={season}
          editing={dialog === "new" ? null : dialog}
          onClose={() => setDialog(null)}
          onTrash={(ep) => void doTrash(ep)}
          trashing={dialog !== "new" && trashingId === dialog.id}
          onBackgroundError={setBgError}
          onSaved={(mode, row) => {
            setDialog(null);
            say(t(mode === "created" ? "programs.epPublished" : "programs.epUpdated", { label: row.label }));
            if (row.id) setOverlay((o) => ({ ...o, [row.id]: row }));
            // Land on the season the episode went into.
            // (Working through the Misplaced tab stays on it.)
            if (season !== MISPLACED) setPickedSeason(keyOf(row));
            // A created/updated episode changes its show's and movie's pages
            // on the legacy site (episodes are always posted PUBLISHED).
            if (programLive && row.id) startLegacyRefresh(row.id);
            router.refresh();
          }}
        />
      ) : null}

      <SavedPill visible={pill !== null} text={pill ?? ""} />
    </section>
  );
}

/** The Misplaced tab's value (season indexes are >= -1). */
const MISPLACED = -2;

/** Why an episode is lost, or null when it's fine (owner, 2026-11-12): an
 *  episode with no season or no episode number belongs nowhere. Dates don't
 *  count: episodes get moved around, a date in another month is normal. */
function misplacedReason(e: AdminEpisode, t: Translate): string | null {
  const why: string[] = [];
  if (e.seasonIndex === undefined || e.seasonIndex < 0) why.push(t("programs.notInSeason"));
  if (e.episode <= 0) why.push(t("programs.noEpisodeNumber"));
  return why.length ? why.join(" · ") : null;
}

/** The season tabs, newest season first. From WordPress's season list when
 *  there is one (every season, even an empty one, as wp-admin lists them),
 *  plus "New season" for a just-created one the list hasn't caught up with.
 *  Episodes filed nowhere are listed under Misplaced. Otherwise one tab per
 *  label season, as before. */
function seasonTabs(seasons: ShowSeason[] | null, all: AdminEpisode[], keyOf: (e: AdminEpisode) => number, t: Translate): { value: number; label: string }[] {
  const keys = new Set(all.map(keyOf));
  if (!seasons) return [...keys].map((s) => ({ value: s, label: s > 0 ? t("programs.seasonN", { n: s }) : t("programs.noSeason") }));
  const known = new Set(seasons.map((s) => s.index));
  const tabs = [
    ...seasons.map((s) => ({ value: s.index, label: seasonName(s, t) })),
    ...[...keys].filter((k) => k >= 0 && !known.has(k)).map((k) => ({ value: k, label: t("programs.newSeason") })),
  ].sort((a, b) => b.value - a.value);
  return tabs;
}

/** A season's tab label: its WordPress name (content, never translated), or
 *  "Season N" in the reader's language when the name is blank. The same rule
 *  as seasonTitle() in episode-label.ts. */
function seasonName(s: ShowSeason, t: Translate): string {
  return s.name || t("programs.seasonN", { n: s.index + 1 });
}

/** The episode grid: ~200px cards, as many as fit (4-5 on a laptop); never
 *  narrower than 140px, so a phone gets two. */
const episodeGrid = css({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 140px), 1fr))",
  gap: "16px 12px",
  "@media (min-width: 640px)": { gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "18px 14px" },
});

/** "10:36នាទី" → "10:36" for the badge on the thumbnail (the unit is obvious
 *  there; the dialog still shows and saves the field as typed). */
function shortRunTime(rt: string): string {
  return rt.replace(/\s*នាទី\s*$/u, "").trim();
}

/** One episode as a card: a 16:9 thumbnail (episode number top-left, duration
 *  bottom-right), the title in two lines, then label · date. The whole card
 *  opens it in the dialog (a stretched button under it); Edit / Trash sit on
 *  the thumbnail above that button, shown on hover or keyboard focus, always
 *  on touch screens. */
function EpisodeCard({
  ep,
  note,
  selected,
  syncing,
  dim,
  onOpen,
  onTrash,
  trashing = false,
}: {
  trashing?: boolean;
  ep: AdminEpisode;
  /** Why it's in the Misplaced tab, under the label line. */
  note?: string;
  selected: boolean;
  syncing: boolean;
  dim: boolean;
  onOpen: () => void;
  onTrash: () => void;
}) {
  const t = useT();
  const runTime = shortRunTime(ep.runTime);
  return (
    <div
      className={css({
        position: "relative",
        display: "grid",
        alignContent: "start",
        gap: "6px",
        minWidth: 0,
        padding: "6px",
        margin: "-6px",
        borderRadius: "14px",
        transition: "background-color token(durations.adminFast) ease, opacity token(durations.adminFast) ease",
        _pointerHover: { background: "var(--colors-admin-fill)", "& [data-row-actions]": { opacity: 1 } },
        _focusWithin: { "& [data-row-actions]": { opacity: 1 } },
        "&[data-selected=true]": { background: "var(--colors-admin-fill-hover)" },
      })}
      data-selected={selected}
      style={{ opacity: dim ? 0.5 : syncing ? 0.75 : 1 }}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-label={t("programs.editNamed", { name: `${ep.label ? `${ep.label} — ` : ""}${ep.title}` })}
        className={css({
          position: "absolute",
          inset: 0,
          padding: 0,
          border: 0,
          borderRadius: "inherit",
          background: "transparent",
          cursor: "pointer",
          _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-2px" },
        })}
      />

      <span className={css({ position: "relative", display: "block", aspectRatio: "16 / 9", borderRadius: "10px", overflow: "hidden", pointerEvents: "none" })} style={{ background: ep.thumbnail ? ac.surface3 : ac.fill }}>
        {ep.thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail; next/image needs remotePatterns for the S3 host
          <img src={ep.thumbnail} alt="" loading="lazy" className={css({ width: "100%", height: "100%", objectFit: "cover", display: "block" })} />
        ) : (
          <span className={css({ display: "grid", placeItems: "center", height: "100%" })} style={{ color: ac.muted }}>
            <Icon name="play" size={20} strokeWidth={1.8} />
          </span>
        )}
        {ep.episode > 0 ? <PictureLabel compact className={css({ position: "absolute" })} style={{ top: 6, left: 6 }}>E{ep.episode}</PictureLabel> : null}
        {runTime ? <PictureLabel compact className={css({ position: "absolute" })} style={{ right: 6, bottom: 6, fontWeight: 500 }}>{runTime}</PictureLabel> : null}
      </span>

      <span
        data-row-actions
        // An armed or busy delete keeps the actions on screen.
        className={css({ position: "absolute", top: "12px", right: "12px", display: "flex", gap: "4px", opacity: 0, transition: "opacity token(durations.adminFast) ease", "@media (hover: none)": { opacity: 1 }, "&:has([data-armed]), &:has(:disabled)": { opacity: 1 } })}
      >
        <PictureButton name="pencil" label={t("programs.editEpisode")} onClick={onOpen} />
        <DeleteButton look="picture" size="sm" label={t("action.moveToTrash")} armedLabel={t("programs.clickToTrash")} busyLabel={t("programs.trashing")} busy={trashing} onConfirm={onTrash} />
      </span>

      <span className={css({ fontSize: "14px", fontWeight: 500, lineHeight: 1.5, lineClamp: 2, overflowWrap: "anywhere", pointerEvents: "none" })} title={ep.title}>
        {ep.title}
      </span>
      <span className={css({ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap", fontSize: "12.5px", fontVariantNumeric: "tabular-nums", pointerEvents: "none" })} style={{ color: ac.muted }}>
        <span>{[ep.label || t("programs.noLabel"), ep.releaseDate].filter(Boolean).join(" · ")}</span>
        {syncing ? (
          <span title={t("programs.syncingTip")}>
            <Badge tone="data">{t("programs.syncing")}</Badge>
          </span>
        ) : null}
      </span>
      {note ? (
        <span className={css({ fontSize: "12.5px", lineHeight: 1.45, overflowWrap: "anywhere", pointerEvents: "none" })} style={{ color: ac.warn }}>
          {note}
        </span>
      ) : null}
    </div>
  );
}

/** Today in Phnom Penh as "YYYY-MM-DD" (en-CA formats as ISO). */
function todayPP(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Phnom_Penh" }).format(new Date());
}

/** The episode dialog: "New episode" (editing null) or "Edit episode". Keyed
 *  per episode / per new form, so its fields start fresh each time.
 *
 *  It can be CLOSED while a publish runs (WordPress's publish hooks can take
 *  a minute; nobody should be stuck behind a modal for that). The write keeps
 *  going; success lands in the list through onSaved as usual, and a failure
 *  after closing is reported through onBackgroundError. */
function EpisodeDialog({
  programId,
  episodes,
  seasons,
  currentSeason,
  editing,
  onClose,
  onTrash,
  onSaved,
  onBackgroundError,
  trashing = false,
}: {
  programId: number;
  episodes: AdminEpisode[];
  /** The show's WordPress seasons; null = the old typed season number. */
  seasons: ShowSeason[] | null;
  /** The tab open in the list: a new episode starts in that season. */
  currentSeason: number;
  editing: AdminEpisode | null;
  onClose: () => void;
  onTrash: (ep: AdminEpisode) => void;
  /** This episode is being trashed (the list owns the write). */
  trashing?: boolean;
  /** Fires with a fully-formed row so the list can show it immediately. */
  onSaved: (mode: "created" | "updated", row: AdminEpisode) => void;
  onBackgroundError: (msg: string) => void;
}) {
  const t = useT();
  const seasonTitle = (s: ShowSeason) => seasonName(s, t);
  // Create: prefill from the newest labelled episode (same season, next
  // number). Edit: seed from the list row so the fields aren't empty while the
  // full episode loads — the row has no video URL and only a display-formatted
  // date, so the real values arrive from loadEpisodeAction below.
  const newest = episodes.find((e) => e.season > 0);
  const [season, setSeason] = useState(String(editing ? editing.season || 1 : (newest?.season ?? 1)));

  // The WordPress season picker (seasons !== null): an index as a string,
  // "new", or "none" (an episode filed in no season, kept as it is).
  const initialPick = (() => {
    if (!seasons) return "none";
    if (editing) return editing.seasonIndex !== undefined && editing.seasonIndex >= 0 ? String(editing.seasonIndex) : "none";
    if (seasons.some((s) => s.index === currentSeason)) return String(currentSeason);
    return seasons.length ? String(seasons[seasons.length - 1].index) : "new";
  })();
  const [pick, setPick] = useState(initialPick);

  // The season number the LABEL carries. A season whose name has a number
  // ("រដូវកាលទី ២") gives it; month-named seasons don't, so the label keeps
  // the episode's own (or the newest episode's) label season, e.g. Daily
  // Feed's S2. A new season is one past the highest, like the plugin names it.
  const labelSeasonFor = (p: string): number => {
    if (!seasons) return Number(season) || 0;
    if (p === "new") return nextSeasonNumber(seasons);
    const s = seasons.find((x) => String(x.index) === p);
    return (s ? seasonNameNumber(s.name) : null) ?? (editing?.season || newest?.season || 1);
  };
  // Next number within that label season (Daily Feed counts on across months).
  const nextEpisodeFor = (ls: number) => episodes.reduce((top, e) => (e.season === ls ? Math.max(top, e.episode) : top), 0) + 1;
  // An episode with no number (empty label) starts EMPTY, not at 1: a made-up
  // 1 looked like WordPress's own number and would be saved as one.
  const [episode, setEpisode] = useState(editing ? (editing.episode > 0 ? String(editing.episode) : "") : String(seasons ? nextEpisodeFor(labelSeasonFor(initialPick)) : (newest?.episode ?? 0) + 1));
  const [title, setTitle] = useState(editing?.title ?? "");
  const [description, setDescription] = useState("");
  const [videoUrl, setVideoUrl] = useState("");
  const [releaseDate, setReleaseDate] = useState(editing ? "" : todayPP());
  const [runTime, setRunTime] = useState(editing?.runTime ?? "");
  // `url` is the small copy the dialog shows; `full` the original, for the
  // full-screen view (the episode load only carries the medium size).
  const [thumb, setThumb] = useState<{ id: number; url: string; full: string } | null>(null);
  const [picking, setPicking] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Editing starts BLOCKED until the real episode lands (see the header note).
  const [loading, setLoading] = useState(editing !== null);
  const [loadFailed, setLoadFailed] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const editingId = editing?.id ?? 0;
  const fallbackThumb = editing?.thumbnail ?? "";

  useEffect(() => {
    if (!editingId) return;
    let cancelled = false;
    void loadEpisodeAction(editingId).then((res) => {
      if (cancelled) return;
      if (!res.ok || !res.episode) {
        setError(res.error ?? t("programs.epLoadFailed"));
        setLoadFailed(true);
        setLoading(false);
        return;
      }
      const e = res.episode;
      if (e.season) setSeason(String(e.season)); // only shown without a season list
      if (e.episode) setEpisode(String(e.episode));
      setTitle(e.title);
      setDescription(e.description);
      setVideoUrl(e.videoUrl);
      setReleaseDate(e.releaseDate);
      setRunTime(e.runTime);
      setThumb(e.thumbId ? { id: e.thumbId, url: e.thumbUrl || fallbackThumb, full: fullSizeUrl(e.thumbUrl || fallbackThumb) } : null);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [editingId, fallbackThumb, t]);

  const submit = async () => {
    if (busy || loading || loadFailed) return;
    if (!title.trim()) {
      setError(t("programs.epTitleFirst"));
      return;
    }
    setBusy(true);
    setError(null);
    const fail = (msg: string) => {
      if (mounted.current) setError(msg);
      else onBackgroundError(`${title}: ${msg}`);
    };
    try {
      const labelSeason = labelSeasonFor(pick);
      const epNo = Number(episode) || 0;
      // Keep the label's shape: the episode's own, or the newest one in the
      // same label season ("S2:26:E555" → "S2:26:E556").
      const labelTemplate = editing ? editing.label : (episodes.find((x) => x.season === labelSeason && x.label)?.label ?? newest?.label ?? "");
      const picked = seasons && pick !== "new" && pick !== "none" ? seasons.find((x) => String(x.index) === pick) : undefined;
      const seasonPick: SeasonPick = !seasons ? null : pick === "new" ? "new" : picked ? { index: picked.index, name: picked.name } : null;
      const payload = { season: labelSeason, episode: epNo, title, description, videoUrl, releaseDate, runTime, thumbId: thumb?.id ?? 0, labelTemplate, seasonPick };
      const res = editing ? await updateEpisodeAction(programId, editing.id, payload) : await createEpisodeAction(programId, payload);
      if (!res.ok) {
        fail(res.error ?? t(editing ? "programs.epSaveFailed" : "programs.epPublishFailed"));
        return;
      }
      const iso = releaseDate.split("-");
      onSaved(editing ? "updated" : "created", {
        id: editing ? editing.id : (res.id ?? 0),
        title,
        label: buildEpisodeLabel(labelTemplate, labelSeason, epNo),
        season: labelSeason,
        episode: epNo,
        // Where the plugin files it: the picked season; a new one lands after
        // the last (the list shows "New season" until it reloads).
        seasonIndex: seasons ? (pick === "new" ? seasons.reduce((m, x) => Math.max(m, x.index), -1) + 1 : picked ? picked.index : (editing?.seasonIndex ?? -1)) : undefined,
        runTime,
        // The date input holds ISO; the list shows dd.mm.yyyy like the loader.
        releaseDate: iso.length === 3 ? `${iso[2]}.${iso[1]}.${iso[0]}` : "",
        thumbnail: thumb?.url || editing?.thumbnail || "",
        permalink: editing?.permalink ?? "",
      });
    } catch (e) {
      fail(e instanceof Error && e.message ? t("programs.requestFailedMsg", { message: e.message }) : t("programs.requestFailedConsole"));
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  const ready = !loading && !loadFailed;

  const trashButton = editing ? (
    <DeleteButton
      label={t("programs.moveToTrashDots")}
      armedLabel={t("programs.clickToMoveToTrash")}
      busyLabel={t("programs.movingToTrash")}
      busy={trashing}
      disabled={busy}
      onConfirm={() => onTrash(editing)}
    />
  ) : null;

  return (
    <Dialog
      title={editing ? t("programs.editEpisode") : t("action.newEpisode")}
      sub={editing ? `${editing.label || t("programs.noLabel")} · ${editing.title}` : t("programs.epNewSub")}
      onClose={onClose}
      escapeDisabled={picking || viewing || trashing}
      width={940}
      footer={
        ready ? (
          <>
            {trashButton}
            <span className={css({ marginLeft: "auto", display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap", justifyContent: "flex-end" })}>
              {busy ? (
                <span role="status" className={css({ fontSize: "12.5px", lineHeight: 1.45 })} style={{ color: ac.muted }}>
                  {t("programs.keepsGoing")}
                </span>
              ) : null}
              <Button variant="ghost" onClick={onClose}>{busy ? t("action.close") : t("action.cancel")}</Button>
              <Button type="submit" form="episode-form" variant="primary" disabled={busy}>
                {busy ? (editing ? t("status.saving") : t("programs.publishing")) : editing ? t("programs.saveEpisode") : t("programs.publishEpisode")}
              </Button>
            </span>
          </>
        ) : null
      }
    >
      {!ready ? (
        <div className={css({ padding: "48px 8px", textAlign: "center", fontSize: "14px" })} style={{ color: loadFailed ? ac.danger : ac.muted }} role={loadFailed ? "alert" : "status"}>
          {loadFailed ? error : t("programs.loadingEpisode")}
        </div>
      ) : (
        <form
          id="episode-form"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
          className={css({ display: "flex", flexDirection: "column", gap: "16px" })}
        >
          {error ? (
            <p role="alert" className={css({ margin: 0, padding: "10px 12px", borderRadius: "12px", fontSize: "13px", lineHeight: 1.55 })} style={{ color: ac.danger, background: ac.dangerTint }}>
              {error}
            </p>
          ) : null}

          {/* Owner's plan (2026-11-12, preview "Program Form Layouts"): the
              thumbnail and the player in a fixed column on the LEFT, the
              fields beside it, no section headings. Both boxes keep their
              16:9 size empty or filled, so nothing jumps when a picture is
              picked or a link pasted. */}
          <div className={css({ display: "grid", gap: "18px", "@media (min-width: 760px)": { gridTemplateColumns: "300px minmax(0, 1fr)", gap: "24px", alignItems: "start" } })}>
            <div className={css({ display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 })}>
              <div>
                <div className={css({ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "8px", marginBottom: "5px" })}>
                  <span className={css({ fontSize: "13px", fontWeight: 500 })}>{t("common.thumbnail")}</span>
                  <span className={css({ fontSize: "12px" })} style={{ color: ac.muted }}>
                    16:9
                  </span>
                </div>
                <div className={css({ position: "relative" })}>
                  <button
                    type="button"
                    onClick={() => setPicking(true)}
                    aria-label={thumb ? t("programs.replaceThumb") : t("programs.chooseThumb")}
                    className={pictureSlotClass}
                    style={{ width: "100%", aspectRatio: "16 / 9", background: thumb ? ac.surface3 : ac.fill }}
                  >
                    {thumb ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail; next/image needs remotePatterns for the S3 host */}
                        <img src={thumb.url} alt="" />
                        <ReplaceStrip />
                      </>
                    ) : (
                      <PictureSlotEmpty hint="1280 × 720" />
                    )}
                  </button>
                  {thumb ? (
                    <PictureButton name="maximize" label={t("programs.viewFullScreen")} onClick={() => setViewing(true)} className={css({ position: "absolute", top: "8px", right: "8px" })} />
                  ) : null}
                </div>
                {thumb ? (
                  <TextButton tone="muted" size="sm" onClick={() => setThumb(null)} className={css({ marginTop: "6px" })}>
                    {t("programs.removeThumb")}
                  </TextButton>
                ) : null}
              </div>
              <div>
                <div className={css({ fontSize: "13px", fontWeight: 500, marginBottom: "5px" })}>{t("programs.video")}</div>
                <VideoBox url={videoUrl} title={title} />
              </div>
            </div>

            <div className={css({ display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 })}>
              <Field label={t("common.title")} required>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("programs.epTitlePlaceholder")} />
              </Field>
              <FormGrid>
                <Field label={t("common.season")}>
                  {seasons ? (
                    <Select
                      value={pick}
                      onChange={(e) => {
                        setPick(e.target.value);
                        // A new episode follows its season's numbering.
                        if (!editing) setEpisode(String(nextEpisodeFor(labelSeasonFor(e.target.value))));
                      }}
                    >
                      {pick === "none" ? <option value="none">{t("programs.noSeason")}</option> : null}
                      {seasons.map((s) => (
                        <option key={s.index} value={String(s.index)}>
                          {seasonTitle(s)}
                        </option>
                      ))}
                      <option value="new">{t("programs.newSeason")}</option>
                    </Select>
                  ) : (
                    <Input value={season} onChange={(e) => setSeason(e.target.value)} inputMode="numeric" />
                  )}
                </Field>
                <Field label={t("common.episode")}>
                  <Input value={episode} onChange={(e) => setEpisode(e.target.value)} inputMode="numeric" placeholder={t("programs.numberPlaceholder")} />
                </Field>
              </FormGrid>
              <FormGrid>
                <Field label={t("common.releaseDate")}>
                  <Input type="date" value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} />
                </Field>
                <Field label={t("common.duration")} optional>
                  <Input value={runTime} onChange={(e) => setRunTime(e.target.value)} placeholder="27:18 នាទី" />
                </Field>
              </FormGrid>
              <Field label={t("common.videoUrl")} info={t("programs.videoInfo")}>
                <Input value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} placeholder="https://vimeo.com/…" />
              </Field>
              <Field label={t("common.description")} optional>
                <Textarea rows={5} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t("programs.epDescPlaceholder")} className={css({ lineHeight: 1.7 })} />
              </Field>
            </div>
          </div>
        </form>
      )}

      {picking ? (
        <MediaPicker
          title={t("programs.epThumbPicker")}
          onPick={(m) => {
            setThumb({ id: m.id, url: m.thumb || m.url, full: m.url });
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      ) : null}

      {viewing && thumb ? <Lightbox src={thumb.full} fallback={thumb.url} onClose={() => setViewing(false)} /> : null}
    </Dialog>
  );
}

/* --- video preview (2026-11-06) ------------------------------------------- */

/** The episode's video as the public episode page will play it (same
 *  resolver, so a link that plays here plays there). Shown as soon as the
 *  address box holds a link and follows it live, so a new link can be checked
 *  before saving. No autoplay: it appears on its own, so it waits for a click. */
/** The player's place, always 16:9: a quiet "paste a link" box until the
 *  Video URL holds one, then the player (or a note when it can't play). */
function VideoBox({ url, title }: { url: string; title: string }) {
  const t = useT();
  if (url.trim()) return <VideoPreview url={url} title={title} />;
  return (
    <div
      className={css({ display: "grid", placeItems: "center", width: "100%", aspectRatio: "16 / 9", borderRadius: "8px", padding: "12px", textAlign: "center", fontSize: "12.5px", lineHeight: 1.45 })}
      style={{ background: ac.fill, color: ac.muted }}
    >
      <span className={css({ display: "grid", justifyItems: "center", gap: "6px", maxWidth: "240px" })}>
        <Icon name="programs" size={22} strokeWidth={1.8} />
        {t("programs.pasteLink")}
      </span>
    </div>
  );
}

function VideoPreview({ url, title }: { url: string; title: string }) {
  const t = useT();
  const video = toVideo({ choice: "", url: url.trim(), attachment: "", embed: "" });

  if (!video || (video.kind !== "vimeo" && video.kind !== "youtube")) {
    return (
      <div
        className={css({ display: "grid", placeItems: "center", width: "100%", aspectRatio: "16 / 9", borderRadius: "8px", padding: "12px", textAlign: "center", fontSize: "12.5px", lineHeight: 1.45 })}
        style={{ background: ac.warnTint, color: ac.warn }}
      >
        {t("programs.cantPlay")}
      </div>
    );
  }

  return (
    <div className={css({ position: "relative", width: "100%", aspectRatio: "16 / 9", borderRadius: "8px", overflow: "hidden", background: "#000000" })}>
      <iframe
        // keyed so a changed link starts a fresh player
        key={video.src}
        src={video.src}
        title={title || t("programs.episodeVideo")}
        allow="autoplay; fullscreen; picture-in-picture; clipboard-write; encrypted-media; web-share"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        className={css({ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0 })}
      />
    </div>
  );
}

/* --- state 1: no episode collection yet ------------------------------------ */

function CreateShowCard({ programId, programTitle, onCreated, reloading }: { programId: number; programTitle: string; onCreated: () => void; reloading: boolean }) {
  const t = useT();
  const [confirming, setConfirming] = useState(false);
  const [requesting, setRequesting] = useState(false);
  // "Creating…" lasts until the page has re-read the program, not only until
  // WordPress answers: the card unmounts when the fresh data says linked.
  const creating = requesting || reloading;
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    setConfirming(false);
    setRequesting(true);
    setError(null);
    try {
      const res = await createShowAction(programId);
      if (!res.ok) {
        setError(res.error ?? t("programs.collectionFailed"));
        return;
      }
      onCreated();
    } catch (e) {
      setError(e instanceof Error && e.message ? t("programs.requestFailedMsg", { message: e.message }) : t("programs.requestFailedConsole"));
    } finally {
      setRequesting(false);
    }
  };

  // The program's name sits inside the sentence in bold: split around {title}.
  // A wording without {title} (the Khmer one, owner 2026-11-13) shows no name.
  const bodyParts = t("programs.createCollectionBody").split("{title}");
  const [bodyBefore, bodyAfter = ""] = bodyParts;

  return (
    <Surface>
      <EmptyState
        icon="programs"
        title={creating ? t("programs.creatingCollection") : t("programs.noSeasonsYet")}
        body={
          creating
            ? t("programs.creatingBody")
            : (error ?? t("programs.collectionBody"))
        }
        action={
          creating ? null : (
            <Button variant="primary" icon="plus" onClick={() => setConfirming(true)}>
              {t("programs.startList")}
            </Button>
          )
        }
      />
      {confirming ? (
        <ConfirmDialog title={t("programs.createCollectionTitle")} confirmLabel={t("programs.createCollection")} tone="default" onConfirm={() => void create()} onCancel={() => setConfirming(false)}>
          {bodyBefore}
          {bodyParts.length > 1 ? <strong style={{ color: ac.text, fontWeight: 600 }}>{programTitle}</strong> : null}
          {bodyAfter}
        </ConfirmDialog>
      ) : null}
    </Surface>
  );
}
