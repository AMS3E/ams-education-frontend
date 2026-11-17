"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { EditableProgram } from "@/lib/admin/program-edit";
import {
  saveProgramAction,
  setProgramStatusAction,
  loadProgramBackdropAction,
  type ProgramPayload,
} from "@/lib/admin/program-actions";
import { adminKeys } from "@/lib/admin/queries";
import { startLegacyRefresh } from "../LegacySiteChip";
import { useT } from "../i18n";

// The program page's shared state (2026-11-05: one page — header + episodes —
// instead of Details | Episodes tabs). The [id] layout hands in the real
// program; the header (ProgramHero) reads it, the edit drawer writes it.
//
// Writes are OPTIMISTIC (house rule): saveDetails() paints the new values at
// once — a PATCH over the server copy — and the patch falls away by
// DERIVATION when router.refresh() delivers a new program object (no effect,
// per the repo's lint). A refused write drops the patch and returns the reason,
// and the drawer reopens with what was typed.
//
// Outside a program page (the New program dialog) there is no provider;
// components that also render there fall back when the context is null.

export type SaveMsg = { kind: "ok" | "err"; text: string } | null;

/** What the picker gave the drawer, so the header can show new art at once. */
export interface ArtPreview {
  posterThumb: string;
  /** "" = keep whatever backdrop picture is already loaded. */
  backdropUrl: string;
}

interface ProgramEditApi {
  /** The program as the page should show it: server copy + any in-flight
   *  patch + a status write the server hasn't confirmed yet. */
  program: EditableProgram;
  /** The program's page on the WORDPRESS site, for the View button (owner,
   *  2026-11-12: View opens WordPress, not this site). "" when it has none
   *  (a draft, or a tv_show container). */
  siteUrl: string;
  /** The backdrop's picture, loaded after first paint. "" while loading or
   *  when there is none — the header shows the blurred poster then. */
  backdropUrl: string;
  /** A write is in flight — drives the "Saving…" label. */
  saving: boolean;
  /** Saving, OR a status write landed but the server data hasn't caught up.
   *  Every action button disables on THIS, not on `saving`. */
  busy: boolean;
  saveMsg: SaveMsg;
  /** The drawer's Save. Resolves once WordPress answered. */
  saveDetails: (payload: ProgramPayload, art: ArtPreview) => Promise<{ ok: boolean; error?: string }>;
  /** Publish / unpublish — status only; the details are the drawer's job. */
  setStatus: (status: "draft" | "publish") => void;
}

const Ctx = createContext<ProgramEditApi | null>(null);

export const useProgramEdit = () => useContext(Ctx);

type Patch = { base: EditableProgram; fields: Partial<EditableProgram> };

export default function ProgramEditProvider({
  program,
  siteUrl,
  children,
}: {
  program: EditableProgram;
  siteUrl: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = useT();
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<SaveMsg>(null);
  const [patch, setPatch] = useState<Patch | null>(null);
  // The status a completed write has ALREADY put in WordPress. `router.refresh()`
  // re-pulls the editor's server data, but that costs a full WordPress round
  // trip (~4s — the known REST floor), so for those seconds `program.status`
  // still reads the OLD value: the pill said "Draft" and the button offered
  // "Publish" again, and a second click started another ~85s write. This is
  // refresh LATENCY, not a stale cache — do not restructure the refresh.
  const [pendingStatus, setPendingStatus] = useState<"draft" | "publish" | null>(null);

  // The backdrop picture, keyed by the attachment id it belongs to so a stale
  // answer for an old id is simply ignored (derived — no reset effect).
  const [backdrop, setBackdrop] = useState<{ forId: number; url: string }>({ forId: 0, url: "" });

  const patched = patch && patch.base === program ? { ...program, ...patch.fields } : program;
  const syncing = pendingStatus !== null && program.status !== pendingStatus;
  const view = syncing ? { ...patched, status: pendingStatus } : patched;

  const backdropId = view.backdropId;
  const haveBackdropFor = backdrop.forId;
  useEffect(() => {
    if (!backdropId || haveBackdropFor === backdropId) return;
    let cancelled = false;
    void loadProgramBackdropAction(program.id, backdropId).then((res) => {
      if (!cancelled) setBackdrop({ forId: backdropId, url: res.url });
    });
    return () => {
      cancelled = true;
    };
  }, [program.id, backdropId, haveBackdropFor]);
  const backdropUrl = backdropId && backdrop.forId === backdropId ? backdrop.url : "";

  const afterWrite = useCallback(
    (wasLive: boolean, nowLive: boolean, statusChanged: boolean) => {
      // The write changed something the OLD WordPress site shows. Our writes
      // skip AMS Cache's purge hooks (the fast-save fix), so kick off the
      // background purge; the chip above the header narrates it.
      if (wasLive || nowLive) startLegacyRefresh(program.id);
      // Title, poster or status changed → the Programs shelf is stale. The
      // server tag is already busted; drop the client cache too.
      void queryClient.invalidateQueries({ queryKey: adminKeys.programs });
      if (statusChanged) {
        // Safety valve: never leave the buttons locked if the refresh never
        // lands (a WP hiccup, a discarded refresh). 5× the measured round trip.
        window.setTimeout(() => setPendingStatus(null), 20_000);
      }
      router.refresh(); // re-pull the (no-store) server data behind the page
    },
    [program.id, queryClient, router],
  );

  const saveDetails = useCallback(
    async (payload: ProgramPayload, art: ArtPreview) => {
      if (saving) return { ok: false, error: t("programs.saveRunning") };
      const base = program;
      setPatch({
        base,
        fields: {
          title: payload.title.trim(),
          description: payload.description,
          releaseDate: payload.releaseDate,
          schedule: payload.schedule,
          posterId: payload.posterId,
          posterThumb: payload.posterId ? art.posterThumb : "",
          backdropId: payload.backdropId,
        },
      });
      // A newly picked backdrop shows straight away, and is remembered under
      // its id so the refreshed data doesn't send the header back to the
      // blurred poster while the loader looks it up again.
      if (payload.backdropId && art.backdropUrl) setBackdrop({ forId: payload.backdropId, url: art.backdropUrl });
      setSaving(true);
      setSaveMsg(null);
      try {
        const res = await saveProgramAction(base.type, base.id, payload, { showId: base.showId });
        if (!res.ok) {
          setPatch(null);
          setSaveMsg({ kind: "err", text: res.error ?? t("programs.saveFailed") });
          return { ok: false, error: res.error ?? t("programs.saveFailed") };
        }
        setSaveMsg({ kind: "ok", text: t("status.saved") });
        afterWrite(base.status === "publish", false, false);
        return { ok: true };
      } catch (e) {
        setPatch(null);
        const error = e instanceof Error && e.message ? t("programs.requestFailedMsg", { message: e.message }) : t("programs.couldntSave");
        setSaveMsg({ kind: "err", text: error });
        return { ok: false, error };
      } finally {
        setSaving(false);
      }
    },
    [program, saving, afterWrite, t],
  );

  const setStatus = useCallback(
    (status: "draft" | "publish") => {
      if (saving || syncing) return;
      const wasLive = program.status === "publish";
      setSaving(true);
      setSaveMsg(null);
      void setProgramStatusAction(program.type, program.id, status).then((res) => {
        setSaving(false);
        if (!res.ok) {
          setSaveMsg({ kind: "err", text: res.error ?? t("programs.statusFailed") });
          return;
        }
        setSaveMsg({ kind: "ok", text: status === "publish" ? t("status.published") : t("programs.movedToDraft") });
        // WordPress HAS this status now — show it and stay busy until the
        // refreshed data agrees.
        setPendingStatus(status);
        afterWrite(wasLive, status === "publish", true);
      });
    },
    [program.type, program.id, program.status, saving, syncing, afterWrite, t],
  );

  return (
    <Ctx.Provider value={{ program: view, siteUrl, backdropUrl, saving, busy: saving || syncing, saveMsg, saveDetails, setStatus }}>
      {children}
    </Ctx.Provider>
  );
}
