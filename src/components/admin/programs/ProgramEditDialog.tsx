"use client";

import { useState } from "react";
import { css } from "@/styled-system/css";
import { ac, type Status } from "../tokens";
import { Button, Field, FormGrid, Input, PictureSlotEmpty, ReplaceStrip, StatusPill, Textarea, pictureSlotClass } from "../ui";
import Dialog from "../Dialog";
import MediaPicker from "../MediaPicker";
import ProgramTrash from "./ProgramTrash";
import { useProgramEdit, type ArtPreview } from "./ProgramEditContext";
import type { ProgramPayload } from "@/lib/admin/program-actions";
import { useT } from "../i18n";
import type { MessageKey } from "@/lib/i18n";

/* -------------------------------------------------------------------------- *
 * "Edit details" — the program's fields in a centered dialog. The program
 * page itself is read-only; this is where the title, dates, description and
 * poster change.
 *
 *   ┌ Edit details                                  ·:·:· × ┐
 *   │ Program name  [Published]                              │
 *   │ Poster 1080×1873 │ Title *                              │
 *   │ [   poster    ]  │ Release date   │ Schedule (!)        │
 *   │ [             ]  │ Description optional (!)            │
 *   │                  │ [                                  ] │
 *   │ [Move to trash…]                     Cancel  [Save]     │
 *   └─────────────────────────────────────────────────────────┘
 *
 * Owner's plan, 2026-11-12 (preview "Program Form Layouts"): the picture in
 * a fixed column on the LEFT, poster only. The background picture is no
 * longer offered (WordPress's new program page doesn't show it); the saved
 * backdrop id is passed back untouched, so nothing in WordPress changes.
 *
 * Save is optimistic: the dialog closes at once and the header shows the new
 * values while WordPress writes. A refusal brings the dialog back with what
 * was typed and the reason (ProgramHero owns that hand-off: `initial` +
 * `error`).
 * -------------------------------------------------------------------------- */

export interface DetailsDraft extends ProgramPayload {
  posterThumb: string;
  /** The picked backdrop's picture; "" = unchanged / the loaded one. */
  backdropUrl: string;
}

const STATUS_WORD: Record<string, Status> = { publish: "Published", pending: "Pending", future: "Scheduled", private: "Private" };
/** The pill's words, from the glossary. */
const STATUS_KEY: Record<string, MessageKey> = { publish: "status.published", pending: "status.pending", future: "status.scheduled", private: "status.private" };

export default function ProgramEditDialog({
  initial,
  error,
  onClose,
  onSave,
}: {
  initial: DetailsDraft;
  error: string | null;
  onClose: () => void;
  onSave: (payload: ProgramPayload, art: ArtPreview) => void;
}) {
  const edit = useProgramEdit();
  const t = useT();
  const [title, setTitle] = useState(initial.title);
  const [desc, setDesc] = useState(initial.description);
  const [release, setRelease] = useState(initial.releaseDate);
  const [schedule, setSchedule] = useState(initial.schedule);
  const [posterId, setPosterId] = useState(initial.posterId);
  const [posterThumb, setPosterThumb] = useState(initial.posterThumb);
  const [picking, setPicking] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const shownError = localError ?? error;
  const status = edit?.program.status ?? "";

  const submit = () => {
    if (!title.trim()) {
      setLocalError(t("programs.titleFirst"));
      return;
    }
    // The backdrop goes back exactly as it was loaded (no longer edited here).
    onSave(
      { title, description: desc, releaseDate: release, schedule, posterId, backdropId: initial.backdropId },
      { posterThumb, backdropUrl: "" },
    );
  };

  return (
    <Dialog
      title={t("programs.editDetails")}
      sub={edit?.program.title || undefined}
      badge={status ? <StatusPill status={STATUS_WORD[status] ?? "Draft"} label={t(STATUS_KEY[status] ?? "status.draft")} /> : null}
      onClose={onClose}
      escapeDisabled={picking}
      width={860}
      footer={
        <>
          <ProgramTrash />
          <span className={css({ flex: 1 })} />
          <Button variant="ghost" onClick={onClose}>
            {t("action.cancel")}
          </Button>
          <Button variant="primary" onClick={submit}>
            {t("action.saveChanges")}
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className={css({ display: "flex", flexDirection: "column", gap: "16px" })}
      >
        {shownError ? (
          <p role="alert" className={css({ margin: 0, padding: "10px 12px", borderRadius: "8px", fontSize: "13px", lineHeight: 1.55 })} style={{ color: ac.danger, background: ac.dangerTint }}>
            {shownError}
          </p>
        ) : null}

        <div className={css({ display: "grid", gap: "18px", "@media (min-width: 720px)": { gridTemplateColumns: "180px minmax(0, 1fr)", gap: "24px", alignItems: "start" } })}>
          {/* The picture, first: the label row is exactly the poster's width,
              so "Poster" and the size end on its two edges. */}
          <div className={css({ width: "180px", maxWidth: "100%" })}>
            <div className={css({ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "8px", marginBottom: "5px" })}>
              <span className={css({ fontSize: "13px", fontWeight: 500 })}>{t("common.poster")}</span>
              <span className={css({ fontSize: "12px", fontVariantNumeric: "tabular-nums" })} style={{ color: ac.muted }}>
                1080 × 1873
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPicking(true)}
              aria-label={posterThumb ? t("programs.replacePoster") : t("programs.choosePoster")}
              className={pictureSlotClass}
              style={{ width: "100%", aspectRatio: "346 / 600", background: posterThumb ? ac.surface3 : ac.fill }}
            >
              {posterThumb ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element -- admin thumbnail; next/image needs remotePatterns for the S3 host */}
                  <img src={posterThumb} alt="" />
                  <ReplaceStrip />
                </>
              ) : (
                <PictureSlotEmpty />
              )}
            </button>
          </div>

          {/* The words. */}
          <div className={css({ display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 })}>
            <Field label={t("common.title")} required>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("programs.namePlaceholder")} />
            </Field>
            <FormGrid>
              <Field label={t("common.releaseDate")}>
                <Input type="date" value={release} onChange={(e) => setRelease(e.target.value)} />
              </Field>
              <Field label={t("programs.scheduleLabel")} optional info={t("programs.scheduleInfo")}>
                <Input value={schedule} onChange={(e) => setSchedule(e.target.value)} placeholder={t("programs.schedulePlaceholderEg")} />
              </Field>
            </FormGrid>
            <Field label={t("common.description")} optional info={t("programs.descriptionInfo")}>
              <Textarea rows={8} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={t("programs.descriptionPlaceholder")} className={css({ lineHeight: 1.7 })} />
            </Field>
          </div>
        </div>
        {/* Enter in a field submits; the visible Save lives in the footer. */}
        <button type="submit" hidden />
      </form>

      {picking ? (
        <MediaPicker
          title={t("programs.posterPickerTitle")}
          onClose={() => setPicking(false)}
          onPick={(m) => {
            setPosterId(m.id);
            setPosterThumb(m.thumb || m.url);
            setPicking(false);
          }}
        />
      ) : null}
    </Dialog>
  );
}
