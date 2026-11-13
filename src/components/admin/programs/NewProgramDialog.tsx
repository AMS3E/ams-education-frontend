"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { css, cx } from "@/styled-system/css";
import { ac } from "../tokens";
import { Icon } from "../icons";
import Dialog from "../Dialog";
import { ReplaceStrip, TextButton, pictureSlotClass, PictureSlotEmpty, Button, Field, FormGrid, Input, Textarea } from "../ui";
import MediaPicker from "../MediaPicker";
import { createProgramAction } from "@/lib/admin/program-actions";
import { startLegacyRefresh } from "../LegacySiteChip";
import { fieldBox, fieldHint } from "../fieldLook";
import { useT } from "../i18n";

/* -------------------------------------------------------------------------- *
 * "New program" in a centered dialog over the Programs list (owner's ask,
 * 2026-11-11: the New program buttons open a dialog instead of a page).
 * Layout (owner's plan, 2026-11-12, preview "Program Form Layouts"): the
 * poster in a fixed 180px column on the LEFT, the fields beside it, no
 * background picture (WordPress's new program page no longer shows it, so a
 * program is created without one). The web address stays a caption under
 * the title; its field only opens on Edit (owner, 2026-11-11).
 *
 * Both buttons create the movie post only (the episode container is made on
 * demand from the program page), then go to the new program's page. Not
 * optimistic: there is no page to show the program on until WordPress has
 * made it, so the dialog stays open and locked while it works.
 * /admin/programs/new (the old page) now forwards to the Programs list.
 * -------------------------------------------------------------------------- */

/** Best-effort Latin slug; "" when nothing survives (e.g. a Khmer title). */
function slugify(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/* ---- the dialog ---------------------------------------------------------- */

export default function NewProgramDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const t = useT();
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [release, setRelease] = useState("");
  const [schedule, setSchedule] = useState("");
  const [slug, setSlug] = useState("");
  const [editingSlug, setEditingSlug] = useState(false);
  const [posterId, setPosterId] = useState(0);
  const [posterThumb, setPosterThumb] = useState("");
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState<null | "draft" | "publish">(null);
  const [error, setError] = useState<string | null>(null);
  const slugInputRef = useRef<HTMLInputElement>(null);

  const locked = busy !== null;
  const hasTitle = title.trim() !== "";
  const autoSlug = slugify(title);
  /** What will be saved: the typed address, else the one from the title. */
  const shownSlug = slugify(slug) || autoSlug;
  /** A Khmer (non-Latin) title with nothing typed: no address possible yet. */
  const needsSlug = hasTitle && !shownSlug;

  // Focus the address field when it opens.
  useEffect(() => {
    if (editingSlug) slugInputRef.current?.focus();
  }, [editingSlug]);

  const startSlug = () => {
    // Start from the address that would be saved, so it can be tweaked.
    if (!slug) setSlug(autoSlug);
    setEditingSlug(true);
  };
  const finishSlug = () => {
    // Left as the title's own address (or emptied): keep following the title.
    if (!slugify(slug) || slugify(slug) === autoSlug) setSlug("");
    setEditingSlug(false);
  };

  const create = async (status: "draft" | "publish") => {
    if (busy || !hasTitle) return;
    if (!shownSlug) {
      setError(t("programs.khmerSlug"));
      setEditingSlug(true);
      return;
    }
    setBusy(status);
    setError(null);
    try {
      const res = await createProgramAction({ title, description: desc, releaseDate: release, schedule, posterId, backdropId: 0, slug: shownSlug, status });
      if (!res.ok || !res.id) {
        setError(res.error ?? t("programs.createFailed"));
        setBusy(null);
        return;
      }
      // A publish puts a new page on the legacy site, so its listings go
      // stale like an article publish. Fire-and-forget; the program page's
      // chip picks the run up (same postId).
      if (status === "publish") startLegacyRefresh(res.id);
      // Stay locked: the dialog goes away with the navigation.
      router.push(`/admin/programs/${res.id}`);
    } catch {
      setError(t("programs.requestFailedConsoleDot"));
      setBusy(null);
    }
  };

  const footerNote = busy ? t("programs.keepTabOpen") : !hasTitle ? t("programs.addTitleHint") : null;

  return (
    <Dialog
      title={t("programs.newProgram")}
      sub={t("programs.newSub")}
      onClose={onClose}
      locked={locked}
      escapeDisabled={picking}
      width={860}
      footer={
        <>
          {footerNote ? (
            <span role="status" className={css({ fontSize: "12.5px", marginRight: "auto" })} style={{ color: ac.muted }}>
              {footerNote}
            </span>
          ) : (
            <span className={css({ flex: 1 })} />
          )}
          <Button variant="ghost" onClick={onClose} disabled={locked}>
            {t("action.cancel")}
          </Button>
          <Button variant="secondary" onClick={() => void create("draft")} disabled={locked || !hasTitle} busy={busy === "draft"}>
            {busy === "draft" ? t("status.saving") : t("programs.saveDraft")}
          </Button>
          <Button variant="primary" onClick={() => void create("publish")} disabled={locked || !hasTitle} busy={busy === "publish"}>
            {busy === "publish" ? t("programs.publishing") : t("programs.publishProgram")}
          </Button>
        </>
      }
    >
      {/* No Enter-to-save: a stray Enter in Title must not create a program. */}
      <form onSubmit={(e) => e.preventDefault()} className={css({ display: "flex", flexDirection: "column", gap: "16px" })}>
        {error ? (
          <p role="alert" className={css({ margin: 0, padding: "10px 12px", borderRadius: "8px", fontSize: "13px", lineHeight: 1.55 })} style={{ color: ac.danger, background: ac.dangerTint }}>
            {error}
          </p>
        ) : null}

        <div className={css({ display: "grid", gap: "18px", "@media (min-width: 720px)": { gridTemplateColumns: "180px minmax(0, 1fr)", gap: "24px", alignItems: "start" } })}>
          {/* The poster first: its label row is exactly the poster's width. */}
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
              disabled={locked}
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
            <div>
              <Field label={t("common.title")} required>
                <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t("programs.namePlaceholder")} disabled={locked} />
              </Field>

              {/* The web address: a caption; the field opens only on Edit. */}
              {editingSlug ? (
                <div className={css({ marginTop: "8px" })}>
                  <div className={css({ display: "flex", alignItems: "center", gap: "8px" })}>
                    <span className={cx(fieldBox, css({ display: "flex", alignItems: "stretch", flex: 1, minWidth: 0, height: "34px", overflow: "hidden" }))}>
                      <span
                        className={css({ display: "grid", placeItems: "center", padding: "0 8px 0 10px", fontSize: "13px", whiteSpace: "nowrap", flex: "none" })}
                        style={{ color: ac.muted, background: ac.fill, borderRight: `1px solid ${ac.border}` }}
                      >
                        /program/
                      </span>
                      <input
                        ref={slugInputRef}
                        aria-label={t("common.webAddress")}
                        value={slug}
                        onChange={(e) => setSlug(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            finishSlug();
                          }
                        }}
                        placeholder={autoSlug || "latin-address"}
                        disabled={locked}
                        className={css({
                          flex: 1,
                          minWidth: 0,
                          padding: "0 12px 0 8px",
                          border: 0,
                          outline: "none",
                          background: "transparent",
                          fontFamily: "inherit",
                          fontSize: "13.5px",
                          color: "var(--colors-admin-text)",
                          _placeholder: { color: "var(--colors-admin-faint)" },
                          "@media (pointer: coarse)": { fontSize: "16px" },
                        })}
                      />
                    </span>
                    <Button onClick={finishSlug} disabled={locked} className={css({ flex: "none" })}>
                      {t("programs.done")}
                    </Button>
                  </div>
                  <span className={fieldHint}>{t("programs.slugHint")}</span>
                </div>
              ) : (
                <div className={css({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "4px 8px", marginTop: "8px", fontSize: "12.5px", lineHeight: 1.5, minWidth: 0 })}>
                  <span className={css({ display: "inline-grid", flex: "none" })} style={{ color: ac.muted }}>
                    <Icon name="link" size={13} strokeWidth={2} />
                  </span>
                  <span style={{ color: ac.muted }}>{t("common.webAddress")}</span>
                  {needsSlug ? (
                    <span style={{ color: ac.warn }}>{t("programs.needsLatin")}</span>
                  ) : (
                    <span className={css({ fontWeight: 600, minWidth: 0, overflowWrap: "anywhere" })} style={{ color: shownSlug ? ac.text : ac.sub }}>
                      /program/{shownSlug || "your-title"}
                    </span>
                  )}
                  <TextButton size="sm" onClick={startSlug} disabled={locked}>
                    {needsSlug ? t("programs.addOne") : t("action.edit")}
                  </TextButton>
                </div>
              )}
            </div>

            <FormGrid>
              <Field label={t("common.releaseDate")} optional>
                <Input type="date" value={release} onChange={(e) => setRelease(e.target.value)} disabled={locked} />
              </Field>
              <Field label={t("programs.scheduleLabel")} optional info={t("programs.scheduleInfo")}>
                <Input value={schedule} onChange={(e) => setSchedule(e.target.value)} placeholder={t("programs.schedulePlaceholder")} disabled={locked} />
              </Field>
            </FormGrid>
            <Field label={t("common.description")} optional info={t("programs.descriptionInfo")}>
              <Textarea rows={6} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={t("programs.descriptionPlaceholder")} disabled={locked} className={css({ lineHeight: 1.7 })} />
            </Field>
          </div>
        </div>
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
