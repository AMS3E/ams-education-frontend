"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { css } from "@/styled-system/css";
import { ac, BRAND_GRADIENT, type Status } from "../tokens";
import { Icon } from "../icons";
import { Breadcrumb, StatusPill, Button, TextButton, pictureButtonClass } from "../ui";
import LegacySiteChip from "../LegacySiteChip";
import ConfirmDialog from "../ConfirmDialog";
import { useProgramEdit } from "./ProgramEditContext";
import ProgramEditDialog, { type DetailsDraft } from "./ProgramEditDialog";
import { useI18n } from "../i18n";
import { kmDate } from "@/lib/i18n/km-date";

/* -------------------------------------------------------------------------- *
 * The program page's header (2026-11-05, owner's ask: "like the streaming
 * sites, but still an admin dashboard"). Replaced the Details form + the
 * Details | Episodes tabs: the page now READS like a title page, and editing
 * happens in a dialog.
 *
 *   Programs › <title>                       Saved · old-site chip
 *   ┌─────────────────────────────────────────────────────────────┐
 *   │ backdrop (blurred poster when none), darkened from the left  │
 *   │ [poster]  ● Published · Program #84595                        │
 *   │           <title>                                            │
 *   │           2023 · <broadcast schedule>                        │
 *   │           <description, 3 lines, More>                       │
 *   │           [Edit details] [View ↗] [Unpublish]                │
 *   └─────────────────────────────────────────────────────────────┘
 *
 * COMPACT since 2026-11-10 (owner's pick from a mockup, with the episode
 * card grid): about half the old height — 84px poster, 22px title, two lines
 * of description, small buttons — so the episodes start high on the screen.
 *
 * The card is always dark (it is a picture), in both themes. It stays a card
 * on the gray ground — rounded, inside the page padding — so it reads as part
 * of the tool, not a public page. The episodes follow on the same page.
 * -------------------------------------------------------------------------- */

/** "1 Jan 2023" in the reader's language ("ទី1 ខែមករា ឆ្នាំ2023" in Khmer,
 *  built by hand in km-date.ts). */
function formatRelease(iso: string, fmt: Intl.DateTimeFormat, km: boolean): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return "";
  if (km) return kmDate(Number(m[1]), Number(m[2]), Number(m[3]), { year: true });
  return fmt.format(new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))));
}

/** The edit dialog's starting values, from the program as loaded. */
function draftOf(program: NonNullable<ReturnType<typeof useProgramEdit>>["program"]): DetailsDraft {
  return {
    title: program.title,
    description: program.description,
    releaseDate: program.releaseDate,
    schedule: program.schedule,
    posterId: program.posterId,
    posterThumb: program.posterThumb,
    backdropId: program.backdropId,
    backdropUrl: "",
  };
}

export default function ProgramHero() {
  const edit = useProgramEdit();
  const { t, intl, locale } = useI18n();
  const dateFmt = useMemo(() => new Intl.DateTimeFormat(intl, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }), [intl]);
  // The Programs wall's "Edit" lands here as ?do=edit (2026-11-11): the
  // details dialog opens straight away, on the first paint.
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  const [dialog, setDialog] = useState<{ initial: DetailsDraft; error: string | null } | null>(() =>
    edit && params.get("do") === "edit" ? { initial: draftOf(edit.program), error: null } : null,
  );
  // Drop ?do= once used, so a reload doesn't reopen the dialog.
  useEffect(() => {
    if (params.get("do") === "edit") router.replace(pathname, { scroll: false });
  }, [params, pathname, router]);
  const [confirmUnpublish, setConfirmUnpublish] = useState(false);
  const [showAll, setShowAll] = useState(false);
  if (!edit) return null;

  const { program, siteUrl, backdropUrl, saving, busy, saveMsg } = edit;
  const title = program.title || `#${program.id}`;
  const published = program.status === "publish";
  const statusLabel: Status = published ? "Published" : program.status === "pending" ? "Pending" : "Draft";
  const released = formatRelease(program.releaseDate, dateFmt, locale === "km");
  const desc = program.description.trim();
  // "More" only when the text can actually run past two lines.
  const long = desc.length > 160 || desc.split("\n").filter(Boolean).length > 1;

  const openEdit = () => setDialog({ initial: draftOf(program), error: null });
  // The title sits inside the confirm's sentence in bold: split around {title}.
  const [unpublishBefore, unpublishAfter = ""] = t("programs.unpublishBody").split("{title}");

  return (
    <div className={css({ marginBottom: "20px" })}>
      {/* Way back + what the last write did. */}
      <div className={css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", minHeight: "28px", marginBottom: "6px" })}>
        <Breadcrumb trail={[{ label: t("common.programs"), href: "/admin/programs" }, { label: title }]} />
        <div className={css({ display: "flex", alignItems: "center", gap: "10px", fontSize: "13px", marginBottom: "10px" })}>
          {saving || saveMsg ? (
            <span role="status" style={{ color: saveMsg?.kind === "err" && !saving ? ac.danger : ac.muted }}>
              {saving ? t("status.saving") : saveMsg?.kind === "ok" ? (
                <span className={css({ display: "inline-flex", alignItems: "center", gap: "4px" })}>
                  <Icon name="check" size={14} strokeWidth={2.4} />
                  {saveMsg.text}
                </span>
              ) : (
                saveMsg?.text
              )}
            </span>
          ) : null}
          <LegacySiteChip postId={program.id} />
        </div>
      </div>

      <section
        aria-label={title}
        className={css({ position: "relative", borderRadius: "16px", overflow: "hidden", color: "#ffffff", isolation: "isolate" })}
        style={{ background: "#18181b", boxShadow: ac.shadowSm }}
      >
        {/* The picture: the backdrop when the program has one. Without one
            (new programs are created without one since 2026-11-12): the dark
            card with the sign-in's dot grid, the dots in the brand's red ->
            plum, fading in from the right so the words on the left stay
            clear (owner, 2026-11-12: a full gradient fill overpowered the
            page). Dashboard only. Two layers: the outer fades, the inner
            cuts the gradient into dots. */}
        {backdropUrl ? null : (
          <div
            aria-hidden
            className={css({ position: "absolute", inset: 0, zIndex: -2, pointerEvents: "none" })}
            style={{ maskImage: DOTS_FADE, WebkitMaskImage: DOTS_FADE }}
          >
            <div
              className={css({ position: "absolute", inset: 0, opacity: 0.9 })}
              style={{ background: BRAND_GRADIENT, maskImage: DOT_GRID, WebkitMaskImage: DOT_GRID, maskSize: "16px 16px", WebkitMaskSize: "16px 16px" }}
            />
          </div>
        )}
        {backdropUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin art; next/image needs remotePatterns for the S3 host
          <img
            key={backdropUrl}
            src={backdropUrl}
            alt=""
            className={css({ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", objectPosition: "center 30%", zIndex: -2, animation: "adminFadeIn 400ms ease" })}
          />
        ) : null}
        {/* Over a photo: darkened from the left (where the text sits) and
            along the foot. The dotted card needs none. */}
        {backdropUrl ? (
          <div
            aria-hidden
            className={css({
              position: "absolute",
              inset: 0,
              zIndex: -1,
              background: "linear-gradient(to top, rgba(9,9,11,0.88) 0%, rgba(9,9,11,0.55) 55%, rgba(9,9,11,0.35) 100%)",
              "@media (min-width: 900px)": {
                background:
                  "linear-gradient(90deg, rgba(9,9,11,0.95) 0%, rgba(9,9,11,0.9) 45%, rgba(9,9,11,0.55) 72%, rgba(9,9,11,0.2) 100%), linear-gradient(to top, rgba(9,9,11,0.55) 0%, rgba(9,9,11,0) 45%)",
              },
            })}
          />
        ) : null}

        <div
          className={css({
            display: "flex",
            alignItems: "flex-start",
            gap: "14px",
            padding: "14px",
            "@media (min-width: 640px)": { alignItems: "center", gap: "20px", padding: "18px 22px" },
          })}
        >
          {/* The poster — click to edit, like the picture on the card. */}
          <button
            type="button"
            onClick={openEdit}
            aria-label={t("programs.editArtwork")}
            title={t("programs.editArtwork")}
            className={css({
              position: "relative",
              flex: "none",
              width: "64px",
              aspectRatio: "346 / 600",
              padding: 0,
              border: 0,
              borderRadius: "9px",
              overflow: "hidden",
              cursor: "pointer",
              background: "rgba(255,255,255,0.08)",
              boxShadow: "0 8px 22px rgba(0,0,0,0.45)",
              transition: "transform token(durations.adminBase) token(easings.adminOut)",
              _motionSafe: { _pointerHover: { transform: "translateY(-2px)" } },
              _focusVisible: { outline: "2px solid #ffffff", outlineOffset: "3px" },
              "@media (min-width: 640px)": { width: "84px" },
            })}
          >
            {program.posterThumb ? (
              // eslint-disable-next-line @next/next/no-img-element -- admin art; next/image needs remotePatterns for the S3 host
              <img src={program.posterThumb} alt="" className={css({ width: "100%", height: "100%", objectFit: "cover", display: "block" })} />
            ) : (
              <span className={css({ display: "grid", placeItems: "center", height: "100%", gap: "6px", fontSize: "12px", color: "rgba(255,255,255,0.7)" })}>
                <Icon name="media" size={22} strokeWidth={1.8} />
              </span>
            )}
          </button>

          <div className={css({ flex: 1, minWidth: 0, maxWidth: "720px" })}>
            <div className={css({ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", fontSize: "12.5px" })}>
              <StatusPill status={statusLabel} label={t(published ? "status.published" : program.status === "pending" ? "status.pending" : "status.draft")} />
              <span style={{ color: "rgba(255,255,255,0.7)" }}>
                {program.type === "movie" ? t("common.program") : t("programs.tvShow")} #{program.id}
              </span>
            </div>

            <h1
              className={css({ margin: "6px 0 0", fontWeight: 700, lineHeight: 1.3, letterSpacing: "-0.01em", overflowWrap: "anywhere", fontSize: "19px", "@media (min-width: 640px)": { fontSize: "22px" } })}
            >
              {title}
            </h1>

            {released || program.schedule ? (
              <div className={css({ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: "16px", rowGap: "4px", marginTop: "4px", fontSize: "13px" })} style={{ color: "rgba(255,255,255,0.82)" }}>
                {released ? (
                  <span className={metaItem}>
                    <Icon name="calendar" size={15} strokeWidth={2} />
                    {released}
                  </span>
                ) : null}
                {program.schedule ? (
                  <span className={metaItem}>
                    <Icon name="clock" size={15} strokeWidth={2} />
                    {program.schedule}
                  </span>
                ) : null}
              </div>
            ) : null}

            {desc ? (
              <div className={css({ marginTop: "6px" })}>
                <p
                  className={css({ margin: 0, fontSize: "13px", lineHeight: 1.65, whiteSpace: "pre-line" })}
                  style={{ color: "rgba(255,255,255,0.86)", ...(showAll ? null : { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }) }}
                >
                  {desc}
                </p>
                {long ? (
                  <TextButton tone="picture" size="sm" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} className={css({ marginTop: "2px" })}>
                    {showAll ? t("programs.less") : t("programs.more")}
                  </TextButton>
                ) : null}
              </div>
            ) : (
              <p className={css({ margin: "6px 0 0", fontSize: "13px" })} style={{ color: "rgba(255,255,255,0.6)" }}>
                {t("programs.noDescription")}
              </p>
            )}

            <div className={css({ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "12px" })}>
              <Button variant="primary" size="sm" icon="pencil" onClick={openEdit} disabled={busy}>
                {t("programs.editDetails")}
              </Button>
              {siteUrl ? (
                <a href={siteUrl} target="_blank" rel="noreferrer" className={pictureButtonClass("glass")} title={t("programs.openOnWebsite")}>
                  {t("action.viewOnSite")}
                  <Icon name="external" size={14} strokeWidth={2} />
                </a>
              ) : null}
              <button
                type="button"
                className={pictureButtonClass("glass")}
                disabled={busy}
                title={published ? t("programs.unpublishTip") : t("programs.publishTip")}
                onClick={() => {
                  // Publishing is instantly reversible — no confirm. Unpublishing
                  // takes a live page down, so it gets one.
                  if (published) setConfirmUnpublish(true);
                  else edit.setStatus("publish");
                }}
              >
                {published ? t("action.unpublish") : t("action.publish")}
              </button>
            </div>
          </div>
        </div>
      </section>

      {dialog ? (
        <ProgramEditDialog
          key={dialog.error ?? "fresh"}
          initial={dialog.initial}
          error={dialog.error}
          onClose={() => setDialog(null)}
          onSave={(payload, art) => {
            // Optimistic: close now, the header already shows the new values.
            setDialog(null);
            void edit.saveDetails(payload, art).then((res) => {
              if (!res.ok) {
                setDialog({
                  initial: { ...payload, posterThumb: art.posterThumb, backdropUrl: art.backdropUrl },
                  error: t("programs.editsKept", { error: res.error ?? t("programs.saveFailed") }),
                });
              }
            });
          }}
        />
      ) : null}

      {confirmUnpublish ? (
        <ConfirmDialog
          title={t("programs.unpublishTitle")}
          confirmLabel={t("action.unpublish")}
          onConfirm={() => {
            setConfirmUnpublish(false);
            edit.setStatus("draft");
          }}
          onCancel={() => setConfirmUnpublish(false)}
        >
          {unpublishBefore}
          <strong style={{ color: ac.text, fontWeight: 600 }}>{title}</strong>
          {unpublishAfter}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

/** The no-backdrop card's dots: a 16px grid of round dots, and where they
 *  show (from the right edge, gone by the middle). */
const DOT_GRID = "radial-gradient(circle, #000 1.6px, transparent 1.9px)";
const DOTS_FADE = "radial-gradient(ellipse 75% 140% at 100% 50%, #000 10%, transparent 72%)";

const metaItem = css({ display: "inline-flex", alignItems: "center", gap: "6px", minWidth: 0, overflowWrap: "anywhere" });

