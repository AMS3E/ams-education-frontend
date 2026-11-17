"use server";

// Server Action for the Programs editor. The Details form (a Client Component)
// collects its fields into a ProgramPayload; this validates, writes through
// core wp/v2/movie|tv_show as the logged-in user, and refreshes the public
// program page's cache tag when the program is live on the site.

import { redirect } from "next/navigation";
import { revalidateTag } from "next/cache";
import {
  updateProgram,
  updateProgramStatus,
  createProgram,
  createShowForProgram,
  syncShowAbout,
  createEpisode,
  updateEpisode,
  readEpisodeForEdit,
  trashProgramPost,
  isTrashed,
  readProgramForEdit,
  isoDateToTs,
  type ProgramType,
  type EditableEpisode,
} from "./program-edit";
import { AdminAuthError, AdminApiError, adminFetch } from "./client";
import { buildEpisodeLabel, type SeasonPick } from "./episode-label";
import { programByPostId } from "@/lib/programs";
import { apiFetch } from "@/lib/api/client";
import type { WpObjectEnvelope, WpProgram } from "@/lib/api/wp-types";
import { getSession } from "@/lib/auth/session";
import { getT } from "@/lib/i18n/server";
import type { MessageKey, Translate } from "@/lib/i18n";

export interface ProgramPayload {
  title: string;
  description: string;
  /** "YYYY-MM-DD" or "". */
  releaseDate: string;
  schedule: string;
  /** Attachment ids from the media picker; 0 = unset/clear. */
  posterId: number;
  backdropId: number;
}

export interface ProgramSaveResult {
  ok: boolean;
  error?: string;
  status?: string;
}

export interface ProgramCreateResult {
  ok: boolean;
  error?: string;
  /** The new movie post id — the editor route to land on. */
  id?: number;
}

/** Create a program — its movie post only (the episode container is created
 *  on demand from the Episodes tab). Draft stays dashboard-only; publish puts
 *  /program/<slug> on the live site immediately via the dynamic registry. */
export async function createProgramAction(
  payload: ProgramPayload & { slug: string; status: "draft" | "publish" },
): Promise<ProgramCreateResult> {
  const t = await getT();
  const title = payload.title.trim();
  if (!title) return { ok: false, error: t("programs.titleFirst") };
  const status = payload.status === "publish" ? "publish" : "draft";

  const slug = payload.slug.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
    return { ok: false, error: t("programs.errLatinSlug") };
  }

  const releaseTs = isoDateToTs(payload.releaseDate);
  if (releaseTs === null) return { ok: false, error: t("programs.releaseDateFormat") };

  try {
    const created = await createProgram({
      title,
      slug,
      status,
      description: payload.description,
      releaseTs,
      schedule: payload.schedule.trim(),
      posterId: payload.posterId,
      backdropId: payload.backdropId,
    });
    // A published create is live routing news — refresh the public registry
    // (poster surfaces + /program/<slug>). Drafts touch nothing public.
    if (status === "publish") revalidateTag("program-registry", "max");
    return { ok: true, id: created.id };
  } catch (e) {
    if (e instanceof AdminAuthError) redirect("/login");
    if (e instanceof AdminApiError) {
      console.warn(`[createProgram] WP ${e.status} on ${e.path}: ${e.detail}`);
      return { ok: false, error: t("programs.errCreateRejected", { status: e.status, path: e.path }) };
    }
    // Not an HTTP rejection: a timeout (WP save hooks — e.g. the Khmer→slug
    // Google-Translate plugin — can run long), unparseable response, or a
    // network drop. Surface the real reason; this is an internal tool.
    const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    console.warn(`[createProgram] ${msg}`);
    return { ok: false, error: t("programs.errCreateProgram", { msg }) };
  }
}

/** Create the program's episode container (DRAFT tv_show + the movie's
 *  _khi_tv_show_id pointer) from the Episodes tab. The id is re-resolved
 *  server-side — the client only says WHICH program. The draft create is
 *  quick; the link write can still be slow when the program is published, so
 *  the tab keeps its spinner. */
export async function createShowAction(programId: number): Promise<ProgramCreateResult> {
  const t = await getT();
  try {
    const program = await readProgramForEdit(programId);
    if (!program || program.type !== "movie") {
      return { ok: false, error: t("programs.errMovieOnly") };
    }
    if (program.showId > 0) return { ok: true, id: program.showId }; // already linked — idempotent
    if (!program.slug) return { ok: false, error: t("programs.errNoSlug") };

    const { showId } = await createShowForProgram({
      id: program.id,
      title: program.title,
      slug: program.slug,
      description: program.description,
      posterId: program.posterId,
    });
    return { ok: true, id: showId };
  } catch (e) {
    if (e instanceof AdminAuthError) redirect("/login");
    if (e instanceof AdminApiError) {
      console.warn(`[createShow] WP ${e.status} on ${e.path}: ${e.detail}`);
      return { ok: false, error: t("programs.errRejected", { status: e.status }) };
    }
    const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    console.warn(`[createShow] ${msg}`);
    return { ok: false, error: t("programs.errCreateCollection", { msg }) };
  }
}

/** What the New-episode dialog collects. */
export interface EpisodePayload {
  season: number;
  episode: number;
  title: string;
  videoUrl: string;
  /** "YYYY-MM-DD" or "". */
  releaseDate: string;
  runTime: string;
  /** Plain text for the episode page's Description box (the excerpt). */
  description: string;
  thumbId: number;
  /** An existing label to keep the shape of ("S2:26:E555"); "" = "S2:E14". */
  labelTemplate: string;
  /** The WordPress season picked in the dialog; null = by the label. */
  seasonPick: SeasonPick;
}

/** Create a published episode under the program's show. Re-resolves the
 *  program server-side to get the show id + a stable slug seed. */
/** Shared validation for the episode dialog's create AND edit paths. Returns
 *  an error message, or the normalized values. */
function normalizeEpisode(
  payload: EpisodePayload,
  t: Translate,
):
  | { error: string }
  | { error?: undefined; title: string; season: number; episode: number; videoUrl: string; releaseTs: number } {
  const title = payload.title.trim();
  if (!title) return { error: t("programs.epTitleFirst") };
  const season = Math.trunc(payload.season);
  const episode = Math.trunc(payload.episode);
  if (season < 1 || season > 99) return { error: t("programs.errSeasonRange") };
  if (episode < 1 || episode > 9999) return { error: t("programs.errEpisodeRange") };
  const videoUrl = payload.videoUrl.trim();
  if (videoUrl && !/^https?:\/\//i.test(videoUrl)) {
    return { error: t("programs.errVideoUrl") };
  }
  const releaseTs = isoDateToTs(payload.releaseDate);
  if (releaseTs === null) return { error: t("programs.releaseDateFormat") };
  return { title, season, episode, videoUrl, releaseTs };
}

/** The dialog's season pick and label template, checked: server actions take
 *  whatever the client sends. */
function cleanPick(p: unknown): SeasonPick {
  if (p === "new") return "new";
  if (p && typeof p === "object") {
    const { index, name } = p as { index?: unknown; name?: unknown };
    if (Number.isInteger(index) && (index as number) >= 0 && typeof name === "string") return { index: index as number, name };
  }
  return null;
}
function cleanTemplate(t: unknown): string {
  return typeof t === "string" && t.length <= 40 ? t : "";
}

/** Shared catch for the program/episode actions: an expired session goes to
 *  login, a WP rejection reports its status, anything else (timeout on a slow
 *  publish hook, network drop) surfaces the real reason — this is an internal
 *  tool, a generic "try again" just hides the cause. */
function programFail(tag: string, e: unknown, t: Translate, what: MessageKey): ProgramCreateResult {
  if (e instanceof AdminAuthError) redirect("/login");
  if (e instanceof AdminApiError) {
    console.warn(`[${tag}] WP ${e.status} on ${e.path}: ${e.detail}`);
    return { ok: false, error: t("programs.errRejected", { status: e.status }) };
  }
  const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
  console.warn(`[${tag}] ${msg}`);
  // `what` is a "Couldn't … — {msg}" key.
  return { ok: false, error: t(what, { msg }) };
}

export async function createEpisodeAction(programId: number, payload: EpisodePayload): Promise<ProgramCreateResult> {
  const t = await getT();
  const v = normalizeEpisode(payload, t);
  if (v.error !== undefined) return { ok: false, error: v.error };
  const { title, season, episode, videoUrl, releaseTs } = v;

  try {
    const program = await readProgramForEdit(programId);
    if (!program) return { ok: false, error: t("programs.notFound") };
    if (program.showId <= 0) return { ok: false, error: t("programs.errNoCollectionYet") };

    const created = await createEpisode({
      showId: program.showId,
      label: buildEpisodeLabel(cleanTemplate(payload.labelTemplate), season, episode),
      slug: `${program.slug || `program-${program.id}`}-s${season}e${episode}`,
      title,
      videoUrl,
      releaseTs,
      runTime: payload.runTime.trim(),
      description: payload.description.trim(),
      thumbId: payload.thumbId,
      seasonPick: cleanPick(payload.seasonPick),
    });
    // The public episode surfaces are busted by the WP plugin's publish
    // webhook; mirror it locally so this deployment refreshes even if the
    // webhook is down: the show's episode lists + the episodes index.
    revalidateTag("episodes", "max");
    revalidateTag(`tv-show:${program.showId}`, "max");
    return { ok: true, id: created.id };
  } catch (e) {
    if (e instanceof AdminAuthError) redirect("/login");
    if (e instanceof AdminApiError) {
      console.warn(`[createEpisode] WP ${e.status} on ${e.path}: ${e.detail}`);
      return { ok: false, error: t("programs.errEpisodeRejected", { status: e.status }) };
    }
    const msg = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    console.warn(`[createEpisode] ${msg}`);
    return { ok: false, error: t("programs.errCreateEpisode", { msg }) };
  }
}

/** Load one episode's editable state for the Edit-episode dialog. Always
 *  fresh — the always-fresh rule: anything about to be EDITED is never served
 *  from a cache (overwrite risk). */
export async function loadEpisodeAction(
  episodeId: number,
): Promise<{ ok: boolean; error?: string; episode?: EditableEpisode }> {
  const t = await getT();
  try {
    const episode = await readEpisodeForEdit(episodeId);
    if (!episode) return { ok: false, error: t("programs.errEpisodeNotFound") };
    return { ok: true, episode };
  } catch (e) {
    return programFail("loadEpisode", e, t, "programs.errLoadEpisode");
  }
}

/** Save an edited episode: title, label, video, date, duration, thumbnail.
 *  The slug and the published status stay put (see EpisodeWrite) so
 *  renumbering never breaks a live URL. */
export async function updateEpisodeAction(
  programId: number,
  episodeId: number,
  payload: EpisodePayload,
): Promise<ProgramCreateResult> {
  const t = await getT();
  const v = normalizeEpisode(payload, t);
  if (v.error !== undefined) return { ok: false, error: v.error };
  const { title, season, episode, videoUrl, releaseTs } = v;

  try {
    const program = await readProgramForEdit(programId);
    if (!program) return { ok: false, error: t("programs.notFound") };

    await updateEpisode(episodeId, {
      label: buildEpisodeLabel(cleanTemplate(payload.labelTemplate), season, episode),
      title,
      videoUrl,
      releaseTs,
      runTime: payload.runTime.trim(),
      description: payload.description.trim(),
      thumbId: payload.thumbId,
      seasonPick: cleanPick(payload.seasonPick),
    });
    // Mirror the WP publish webhook locally so this deployment refreshes even
    // if the webhook is down.
    revalidateTag("episodes", "max");
    if (program.showId > 0) revalidateTag(`tv-show:${program.showId}`, "max");
    return { ok: true, id: episodeId };
  } catch (e) {
    return programFail("updateEpisode", e, t, "programs.errSaveEpisode");
  }
}

/**
 * Trash a post, then believe the SITE rather than the request. WordPress
 * routinely completes a delete and misses the deadline answering (the slow
 * publish-path hooks run on the way out too), which surfaced as
 * "TimeoutError… couldn't trash" on a program that was already gone. On any
 * failure, re-read the post: still there = a real failure, worth rethrowing.
 */
async function trashOrConfirm(type: ProgramType | "episode", id: number, timeoutMs?: number): Promise<void> {
  try {
    await trashProgramPost(type, id, timeoutMs);
  } catch (e) {
    const gone = await isTrashed(type, id).catch(() => false);
    if (!gone) throw e;
    console.warn(`[trash] ${type} ${id}: request failed but the post IS trashed — treating as success.`);
  }
}

/** Move an episode to the trash — recoverable from wp-admin's Trash. */
export async function trashEpisodeAction(programId: number, episodeId: number): Promise<ProgramCreateResult> {
  const t = await getT();
  try {
    const program = await readProgramForEdit(programId);
    if (!program) return { ok: false, error: t("programs.notFound") };

    await trashOrConfirm("episode", episodeId);
    revalidateTag("episodes", "max");
    if (program.showId > 0) revalidateTag(`tv-show:${program.showId}`, "max");
    return { ok: true, id: episodeId };
  } catch (e) {
    return programFail("trashEpisode", e, t, "programs.errTrashEpisode");
  }
}

/** Delete an EMPTY season from the program's show (afa 1.28.0). WordPress
 *  refuses a season that still holds an episode, or one that changed since the
 *  page loaded; its own words are passed back. */
export async function deleteSeasonAction(programId: number, index: number, name: string): Promise<ProgramCreateResult> {
  const t = await getT();
  if (!Number.isInteger(index) || index < 0 || typeof name !== "string") return { ok: false, error: t("programs.errSeasonCantDelete") };
  try {
    const program = await readProgramForEdit(programId);
    if (!program) return { ok: false, error: t("programs.notFound") };
    if (program.showId <= 0) return { ok: false, error: t("programs.errNoCollection") };
    await adminFetch(`/wp/v2/web/tv-show-seasons/delete`, { method: "POST", body: { tv_show: program.showId, index, name } });
    revalidateTag("episodes", "max");
    revalidateTag(`tv-show:${program.showId}`, "max");
    return { ok: true };
  } catch (e) {
    if (e instanceof AdminApiError && e.status === 404 && e.detail.includes("rest_no_route")) {
      return { ok: false, error: t("programs.errSeasonPlugin") };
    }
    if (e instanceof AdminApiError && (e.status === 409 || e.status === 404)) {
      let message = "";
      try {
        message = String((JSON.parse(e.detail) as { message?: string }).message ?? "");
      } catch {
        // not JSON
      }
      return { ok: false, error: message || t("programs.errSeasonRefused") };
    }
    return programFail("deleteSeason", e, t, "programs.errDeleteSeason");
  }
}

/**
 * Move a whole program to the trash. Its companion tv_show (the episode
 * container) goes too — the container has no page of its own, so leaving it
 * behind only orphans it.
 *
 * The EPISODES are deliberately left alone: trashing them one REST call at a
 * time (~4s each, shows run to hundreds) can't complete inside a request, and
 * with the container gone they no longer surface anywhere on the public site.
 * Clear them in wp-admin if you want them gone for good.
 */
export async function trashProgramAction(programId: number): Promise<ProgramCreateResult> {
  const t = await getT();
  try {
    const program = await readProgramForEdit(programId);
    if (!program) return { ok: false, error: t("programs.notFound") };

    // Resolve the public slug BEFORE the delete, while the registry still maps
    // this post id to a route.
    const ref = program.status === "publish" ? await programByPostId(program.id) : undefined;

    // The program itself is the operation. If this fails, nothing else runs —
    // the container must not be orphaned by a half-done delete.
    await trashOrConfirm(program.type, program.id);

    // Only a movie owns a SEPARATE container. Opening a tv_show directly
    // reports its own id as showId — that must not be trashed twice.
    if (program.type === "movie" && program.showId > 0) {
      // Deliberately NON-FATAL: the program the user asked to delete is
      // already gone, and a leftover container has no page and no route. A
      // second slow delete failing must not report the whole thing as failed.
      // Short deadline on purpose: chaining two full 120s deletes could spin
      // the dialog for ~4 minutes. If WordPress overruns this it still
      // finishes the delete on its own — we just stop waiting to say so.
      try {
        await trashOrConfirm("tv_show", program.showId, 30_000);
      } catch (e) {
        console.warn(`[trashProgram] container ${program.showId} left behind:`, e);
      }
      revalidateTag("episodes", "max");
      revalidateTag(`tv-show:${program.showId}`, "max");
    }

    if (ref) revalidateTag(`program:${ref.slug}`, "max");
    if (program.status === "publish") revalidateTag("program-registry", "max");
    return { ok: true, id: program.id };
  } catch (e) {
    return programFail("trashProgram", e, t, "programs.errTrashProgram");
  }
}

/**
 * Cache busting shared by every program write.
 *
 * `statusChanged` is the important flag: publishing ADDS a public route and
 * unpublishing REMOVES one, so the routing registry has to refresh either way
 * — keying off "is now published" alone would leave an unpublished program
 * still routed until the ISR window expired.
 */
async function bustProgram(id: number, nowPublished: boolean, statusChanged: boolean): Promise<void> {
  // Public program pages (and landing banners) cache under program:<slug>; the
  // registry maps this post id to that slug. Scoped to the one program — no
  // blanket tag, to stay friendly to the Vercel ISR-writes cap. Resolved even
  // when unpublishing: the registry copy still knows the slug of the page we
  // need to tear down.
  const ref = await programByPostId(id);
  if (ref) revalidateTag(`program:${ref.slug}`, "max");
  if (nowPublished || statusChanged) revalidateTag("program-registry", "max");
}

/**
 * Save the Details form. `opts.status` is optional: omitted, the program keeps
 * whatever status it has (the plain Save); set, this is also the
 * Publish/Unpublish action, so the fields on screen are saved in the same
 * write rather than being silently dropped.
 *
 * `opts.showId` is a movie-program's episode collection. Its description and
 * poster are written alongside the movie (see syncShowAbout: the WordPress
 * watch page's About box reads the collection, not the movie). The two writes
 * go out together, so the save takes as long as the slower one, not both.
 */
export async function saveProgramAction(
  type: ProgramType,
  id: number,
  payload: ProgramPayload,
  opts: { status?: "draft" | "publish"; showId?: number } = {},
): Promise<ProgramSaveResult> {
  const t = await getT();
  const title = payload.title.trim();
  if (!title) return { ok: false, error: t("programs.titleFirst") };

  const releaseTs = isoDateToTs(payload.releaseDate);
  if (releaseTs === null) return { ok: false, error: t("programs.releaseDateFormat") };

  const { status } = opts;
  // A tv_show program IS its own collection: the write below already lands there.
  const showId = type === "movie" && opts.showId && opts.showId > 0 && opts.showId !== id ? opts.showId : 0;

  let savedStatus: string;
  let showErr: unknown = null;
  try {
    const [movieRes, showRes] = await Promise.allSettled([
      updateProgram(type, id, {
        title,
        description: payload.description,
        releaseTs,
        schedule: payload.schedule.trim(),
        posterId: payload.posterId,
        backdropId: payload.backdropId,
        status,
      }),
      showId ? syncShowAbout(showId, { description: payload.description, posterId: payload.posterId }) : Promise.resolve(),
    ]);
    if (movieRes.status === "rejected") throw movieRes.reason;
    savedStatus = movieRes.value.status;
    if (showRes.status === "rejected") showErr = showRes.reason;
    await bustProgram(id, savedStatus === "publish", status !== undefined);
  } catch (e) {
    if (e instanceof AdminAuthError) redirect("/login");
    return {
      ok: false,
      error:
        e instanceof AdminApiError
          ? t("programs.errSaveRejected")
          : t("programs.couldntSave"),
    };
  }

  // The program saved but its collection didn't: the dashboard is right and
  // the website's About box is not. Saving again redoes both, harmlessly.
  if (showErr) {
    if (showErr instanceof AdminAuthError) redirect("/login");
    const msg = showErr instanceof Error ? `${showErr.name}: ${showErr.message}` : String(showErr);
    console.warn(`[saveProgram] About copy to collection ${showId} failed: ${msg}`);
    return { ok: false, error: t("programs.errAboutSync") };
  }
  return { ok: true, status: savedStatus };
}

/** Publish / unpublish without touching the fields — the top bar's status
 *  button when no Details form is mounted (i.e. on the Episodes tab). */
export async function setProgramStatusAction(
  type: ProgramType,
  id: number,
  status: "draft" | "publish",
): Promise<ProgramSaveResult> {
  const t = await getT();
  try {
    const saved = await updateProgramStatus(type, id, status);
    await bustProgram(id, saved.status === "publish", true);
    return { ok: true, status: saved.status };
  } catch (e) {
    if (e instanceof AdminAuthError) redirect("/login");
    return {
      ok: false,
      error:
        e instanceof AdminApiError
          ? t(status === "publish" ? "programs.errPublishRejected" : "programs.errUnpublishRejected")
          : t("programs.errStatus"),
    };
  }
}

/** The backdrop's picture for the program page's header. The editor's program
 *  read carries only the backdrop's attachment id (a URL would cost a second
 *  ~4s REST call on every open), so the header asks for it AFTER it has
 *  painted, blurred poster first. Display-only, so a cache is fine here:
 *   1. a published program the registry knows → the public site's own
 *      `web/program` read (same URL + tags as lib/programs, so usually a cache
 *      hit costing no WordPress call);
 *   2. otherwise (a draft, or the public read fails) → the attachment itself.
 *  Never throws: "" just leaves the blurred poster in place. */
export async function loadProgramBackdropAction(programId: number, backdropId: number): Promise<{ url: string }> {
  if (!backdropId) return { url: "" };
  // Gate on a session like every admin read — the attachment read below would
  // demand one anyway; the public read would not.
  const session = await getSession();
  if (!session) return { url: "" };

  try {
    const ref = await programByPostId(programId);
    if (ref) {
      const env = await apiFetch<WpObjectEnvelope<WpProgram>>(`/wp/v2/web/program?id=${ref.postId}`, {
        revalidate: 3600,
        tags: ["program", `program:${ref.slug}`],
      });
      const url = env.data?.backdrop?.url;
      if (url) return { url };
    }
  } catch {
    // fall through to the attachment
  }

  try {
    const { data } = await adminFetch<{
      source_url?: string;
      media_details?: { sizes?: Record<string, { source_url?: string }> };
    }>(`/wp/v2/media/${backdropId}`, { query: { _fields: "source_url,media_details" } });
    const sizes = data?.media_details?.sizes;
    return { url: sizes?.large?.source_url ?? sizes?.medium_large?.source_url ?? data?.source_url ?? "" };
  } catch {
    return { url: "" };
  }
}
