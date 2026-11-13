"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { css, cx } from "@/styled-system/css";
import { ac, BRAND_GRADIENT } from "./tokens";
import { Icon } from "./icons";
import { MY_CHIP_QUERY_KEY, type ChipData } from "./AccountMenu";
import Dialog from "./Dialog";
import { Breadcrumb, Button, Field, FormGrid, Input, Textarea, TextButton, Spinner, pictureButtonClass } from "./ui";
import type { MyStats, Profile, ProfileAvatar } from "@/lib/admin/settings";
import { saveProfile, setMyAvatar } from "@/lib/admin/screen-actions";
import { conversionSource, convertedNote, uploadImageFile } from "./upload-client";
import { useI18n, useT } from "./i18n";
import { kmMonth, kmYear, siteYearMonth } from "@/lib/i18n/km-date";

/* -------------------------------------------------------------------------- *
 * The Profile page (owner's pick "A · Dark banner" off a preview, 2026-11-12;
 * it was three stacked form cards). A profile first, a form only on request:
 *
 *   Account › Profile                                         Saved ✓
 *   ┌──────────────────────────────────────────────── dark, brand dots ┐
 *   │ (picture)  Administrator                                          │
 *   │            SothKimlengAMS                                         │
 *   │            @slug · Joined Jan 2023 · ams.com.kh                   │
 *   │            bio…                                                   │
 *   │            [Edit profile] [Change password] [View author page ↗]  │
 *   └───────────────────────────────────────────────────────────────────┘
 *   [Total views] [Published] [This month] [Drafts]     (afa 1.27.0)
 *
 * The picture still applies the moment its upload finishes (see the note on
 * applyAvatar: a picture that waited for Save read as "uploaded, then gone").
 * Text fields and the password save from their windows.
 * -------------------------------------------------------------------------- */

type Msg = { kind: "ok" | "err"; text: string };

const WP_ORIGIN = process.env.NEXT_PUBLIC_WP_ORIGIN ?? "https://education.ams.com.kh";

export default function ProfileView({ profile: initial, stats }: { profile: Profile; stats: MyStats | null }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [profile, setProfile] = useState(initial);
  const [avatar, setAvatar] = useState<ProfileAvatar | null>(initial.avatar);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [converting, setConverting] = useState<string | null>(null);
  const [msg, setMsg] = useState<Msg | null>(null);
  const [editing, setEditing] = useState(false);
  const [changingPass, setChangingPass] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { t, intl, locale } = useI18n();
  // The reader's language. English keeps en-US here (en-GB writes "Sept").
  const dateLocale = locale === "en" ? "en-US" : intl;
  const NUM = new Intl.NumberFormat(locale === "en" ? "en-US" : intl);
  const JOINED = new Intl.DateTimeFormat(dateLocale, { month: "short", year: "numeric", timeZone: "Asia/Phnom_Penh" });

  /** Point the account at `next` (null clears). The picture only changes once
   *  WordPress has agreed; the sidebar chip is told at the same time. */
  const applyAvatar = async (next: ProfileAvatar | null, note?: string | null) => {
    const res = await setMyAvatar(next?.id ?? 0);
    if (!res.ok) {
      setMsg({ kind: "err", text: res.error ?? t("core.profile.pictureUpdateFailed") });
      return;
    }
    setAvatar(next);
    queryClient.setQueryData<ChipData>(MY_CHIP_QUERY_KEY, (prev) => ({ roleLabel: prev?.roleLabel ?? null, url: next?.url ?? null }));
    setMsg({ kind: "ok", text: next ? (note ? t("core.profile.pictureUpdatedNote", { note }) : t("core.profile.pictureUpdated")) : t("core.profile.pictureRemoved") });
  };

  const pickAvatar = async (file: File) => {
    setAvatarBusy(true);
    setConverting(conversionSource(file));
    setMsg(null);
    const res = await uploadImageFile(file, t); // never throws
    setConverting(null);
    if (!res.ok || !res.id) {
      setAvatarBusy(false);
      setMsg({ kind: "err", text: res.error ?? t("core.profile.pictureUploadFailed") });
      return;
    }
    await applyAvatar({ id: res.id, url: res.thumb || res.url || "" }, convertedNote(res, t));
    setAvatarBusy(false);
  };

  const removeAvatar = async () => {
    setAvatarBusy(true);
    setMsg(null);
    await applyAvatar(null);
    setAvatarBusy(false);
  };

  const choosePicture = () => {
    if (!avatarBusy) fileRef.current?.click();
  };

  // Khmer by hand ("ខែវិច្ឆិកា ឆ្នាំ2026", km-date.ts), not the browser's Intl.
  const joined = !stats?.registered
    ? ""
    : locale === "km"
      ? (([y, m]) => `${kmMonth(m)} ${kmYear(y)}`)(siteYearMonth(new Date(stats.registered)))
      : JOINED.format(new Date(stats.registered));
  const site = websiteLabel(profile.url);
  const bio = profile.description.trim();
  const longBio = bio.length > 180 || bio.split("\n").filter(Boolean).length > 2;
  // Your author page on the WORDPRESS site (owner, 2026-11-12), which only
  // exists once you have a published article.
  const authorPath = profile.username && (stats === null || stats.published > 0) ? `${WP_ORIGIN}/author/${encodeURIComponent(profile.username)}/` : "";

  return (
    <div>
      {/* Way back + what the last write did. */}
      <div className={css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", flexWrap: "wrap", minHeight: "28px", marginBottom: "6px" })}>
        <Breadcrumb trail={[{ label: t("core.profile.trailAccount") }, { label: t("core.profile.pageTitle") }]} />
        {msg || avatarBusy ? (
          <span role="status" className={css({ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "13px", marginBottom: "10px" })} style={{ color: msg?.kind === "err" && !avatarBusy ? ac.danger : ac.muted }}>
            {avatarBusy ? (
              <>
                <Spinner size={12} />
                {converting ? t("core.upload.converting", { format: converting }) : t("core.profile.pictureUpdating")}
              </>
            ) : (
              <>
                {msg?.kind === "ok" ? <Icon name="check" size={14} strokeWidth={2.4} /> : null}
                {msg?.text}
              </>
            )}
          </span>
        ) : null}
      </div>

      <section
        aria-label={profile.name || t("core.profile.pageTitle")}
        className={css({ position: "relative", borderRadius: "16px", overflow: "hidden", color: "#ffffff", isolation: "isolate" })}
        style={{ background: "#18181b", boxShadow: ac.shadowSm }}
      >
        {/* The program header's dot grid: brand red -> plum dots, fading in
            from the right so the words on the left stay clear. */}
        <div aria-hidden className={css({ position: "absolute", inset: 0, zIndex: -1, pointerEvents: "none" })} style={{ maskImage: DOTS_FADE, WebkitMaskImage: DOTS_FADE }}>
          <div
            className={css({ position: "absolute", inset: 0, opacity: 0.9 })}
            style={{ background: BRAND_GRADIENT, maskImage: DOT_GRID, WebkitMaskImage: DOT_GRID, maskSize: "16px 16px", WebkitMaskSize: "16px 16px" }}
          />
        </div>

        <div
          className={css({
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: "16px",
            padding: "20px",
            "@media (min-width: 640px)": { flexDirection: "row", alignItems: "center", gap: "26px", padding: "26px 30px" },
          })}
        >
          {/* The picture: click to change it. */}
          <button
            type="button"
            onClick={choosePicture}
            disabled={avatarBusy}
            aria-label={avatar ? t("core.profile.changeYourPicture") : t("core.profile.addAPicture")}
            title={avatar ? t("core.profile.changeYourPicture") : t("core.profile.addAPicture")}
            className={css({
              position: "relative",
              flex: "none",
              width: "92px",
              height: "92px",
              padding: 0,
              border: 0,
              borderRadius: "999px",
              cursor: "pointer",
              boxShadow: "0 0 0 4px rgba(255,255,255,0.12), 0 10px 26px rgba(0,0,0,0.45)",
              transition: "transform token(durations.adminBase) token(easings.adminOut)",
              _motionSafe: { _pointerHover: { transform: "translateY(-2px)" } },
              _focusVisible: { outline: "2px solid #ffffff", outlineOffset: "4px" },
              _disabled: { cursor: "progress" },
              "@media (min-width: 640px)": { width: "116px", height: "116px" },
            })}
          >
            <span className={css({ position: "absolute", inset: 0, borderRadius: "999px", overflow: "hidden", display: "grid", placeItems: "center" })} style={{ background: BRAND_GRADIENT }}>
              {avatar?.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- WP media URLs aren't in next/image's remotePatterns
                <img src={avatar.url} alt="" className={css({ width: "100%", height: "100%", objectFit: "cover", display: "block" })} />
              ) : (
                <span className={css({ fontSize: "30px", fontWeight: 600, "@media (min-width: 640px)": { fontSize: "36px" } })}>{profile.initials}</span>
              )}
              {avatarBusy ? (
                <span className={css({ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "rgba(0,0,0,0.5)" })}>
                  <Spinner size={22} />
                </span>
              ) : null}
            </span>
            <span
              aria-hidden
              className={css({ position: "absolute", right: "0", bottom: "0", width: "30px", height: "30px", borderRadius: "999px", display: "grid", placeItems: "center", boxShadow: "0 2px 6px rgba(0,0,0,0.3)" })}
              style={{ background: "#ffffff", color: "#18181b" }}
            >
              <Icon name="camera" size={15} strokeWidth={2} />
            </span>
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className={css({ display: "none" })}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = ""; // picking the same file again still fires
              if (f) void pickAvatar(f);
            }}
          />

          <div className={css({ flex: 1, minWidth: 0, maxWidth: "760px" })}>
            <span
              className={css({ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "12px", fontWeight: 500, padding: "2px 9px", borderRadius: "999px" })}
              style={{ background: "rgba(94,234,212,0.16)", color: "#99f6e4" }}
            >
              <span className={css({ width: "6px", height: "6px", borderRadius: "999px", background: "currentColor" })} />
              {profile.roleLabel}
            </span>

            <h1 className={css({ margin: "8px 0 0", fontWeight: 700, lineHeight: 1.25, letterSpacing: "-0.015em", "[lang=km] &": { letterSpacing: 0 }, overflowWrap: "anywhere", fontSize: "22px", "@media (min-width: 640px)": { fontSize: "27px" } })}>
              {profile.name || profile.username}
            </h1>

            <div className={css({ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: "16px", rowGap: "4px", marginTop: "6px", fontSize: "13px" })} style={{ color: "rgba(255,255,255,0.72)" }}>
              {profile.username ? (
                <span className={metaItem}>
                  <Icon name="at" size={14} strokeWidth={2} />
                  {profile.username}
                </span>
              ) : null}
              {joined ? (
                <span className={metaItem}>
                  <Icon name="calendar" size={14} strokeWidth={2} />
                  {t("time.joined")} {joined}
                </span>
              ) : null}
              {site ? (
                <a href={profile.url} target="_blank" rel="noreferrer" className={cx(metaItem, metaLink)}>
                  <Icon name="link" size={14} strokeWidth={2} />
                  {site}
                </a>
              ) : null}
            </div>

            {bio ? (
              <div className={css({ marginTop: "8px" })}>
                <p
                  className={css({ margin: 0, fontSize: "13.5px", lineHeight: 1.7, whiteSpace: "pre-line" })}
                  style={{ color: "rgba(255,255,255,0.86)", ...(showAll ? null : { display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }) }}
                >
                  {bio}
                </p>
                {longBio ? (
                  <TextButton tone="picture" size="sm" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} className={css({ marginTop: "2px" })}>
                    {showAll ? t("core.profile.less") : t("core.profile.more")}
                  </TextButton>
                ) : null}
              </div>
            ) : (
              <p className={css({ margin: "8px 0 0", fontSize: "13px" })} style={{ color: "rgba(255,255,255,0.6)" }}>
                {t("core.profile.noBio")}
              </p>
            )}

            <div className={css({ display: "flex", flexWrap: "wrap", gap: "8px", marginTop: "14px" })}>
              <Button variant="primary" size="sm" icon="pencil" onClick={() => setEditing(true)}>
                {t("core.profile.edit")}
              </Button>
              <button type="button" className={pictureButtonClass("glass")} onClick={() => setChangingPass(true)}>
                <Icon name="lock" size={14} strokeWidth={2} />
                {t("core.profile.changePassword")}
              </button>
              {authorPath ? (
                <a href={authorPath} target="_blank" rel="noreferrer" className={pictureButtonClass("glass")} title={t("core.profile.authorPageTip")}>
                  {t("core.profile.authorPage")}
                  <Icon name="external" size={14} strokeWidth={2} />
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      {stats ? (
        <div className={css({ display: "grid", gap: "12px", marginTop: "16px", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", "@media (min-width: 900px)": { gridTemplateColumns: "repeat(4, minmax(0, 1fr))" } })}>
          <StatTile label={t("stat.totalViews")} value={stats.views === null ? "—" : NUM.format(stats.views)} sub={stats.views === null ? t("core.profile.viewsUnavailable") : t("core.profile.viewsSub")} accent />
          <StatTile label={t("core.profile.published")} value={NUM.format(stats.published)} sub={t("core.profile.publishedSub")} />
          <StatTile label={t("core.profile.thisMonth")} value={NUM.format(stats.thisMonth)} sub={t("core.profile.thisMonthSub", { month: locale === "km" ? kmMonth(siteYearMonth(new Date())[1]) : new Intl.DateTimeFormat(dateLocale, { month: "short", timeZone: "Asia/Phnom_Penh" }).format(new Date()) })} />
          <StatTile label={t("core.profile.drafts")} value={NUM.format(stats.drafts)} sub={t("core.profile.draftsSub")} />
        </div>
      ) : null}

      {editing ? (
        <EditProfileDialog
          profile={profile}
          avatar={avatar}
          avatarBusy={avatarBusy}
          onChoosePicture={choosePicture}
          onRemovePicture={() => void removeAvatar()}
          onClose={() => setEditing(false)}
          onSaved={(next) => {
            setProfile(next);
            setEditing(false);
            setMsg({ kind: "ok", text: t("core.profile.saved") });
            router.refresh();
          }}
        />
      ) : null}

      {changingPass ? (
        <PasswordDialog
          onClose={() => setChangingPass(false)}
          onSaved={() => {
            setChangingPass(false);
            setMsg({ kind: "ok", text: t("core.profile.passwordChanged") });
          }}
        />
      ) : null}
    </div>
  );
}

/** One number under the header. The first (views) takes the accent. */
function StatTile({ label, value, sub, accent = false }: { label: string; value: string; sub: string; accent?: boolean }) {
  return (
    <div className={css({ padding: "16px 18px", borderRadius: "14px", minWidth: 0 })} style={{ background: ac.surface, boxShadow: ac.shadowSm }}>
      <div className={css({ fontSize: "12.5px" })} style={{ color: ac.muted }}>
        {label}
      </div>
      <div className={css({ marginTop: "2px", fontSize: "24px", fontWeight: 600, letterSpacing: "-0.01em", fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" })} style={{ color: accent ? ac.accentText : ac.text }}>
        {value}
      </div>
      <div className={css({ fontSize: "12px" })} style={{ color: ac.muted }}>
        {sub}
      </div>
    </div>
  );
}

/** Names, email, website and bio, with the picture on the left (the program's
 *  Edit details layout). The picture's buttons apply at once, like the header. */
function EditProfileDialog({
  profile,
  avatar,
  avatarBusy,
  onChoosePicture,
  onRemovePicture,
  onClose,
  onSaved,
}: {
  profile: Profile;
  avatar: ProfileAvatar | null;
  avatarBusy: boolean;
  onChoosePicture: () => void;
  onRemovePicture: () => void;
  onClose: () => void;
  onSaved: (next: Profile) => void;
}) {
  const [name, setName] = useState(profile.name);
  const [firstName, setFirstName] = useState(profile.firstName);
  const [lastName, setLastName] = useState(profile.lastName);
  const [email, setEmail] = useState(profile.email);
  const [url, setUrl] = useState(profile.url);
  const [bio, setBio] = useState(profile.description);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useT();

  const submit = async () => {
    if (!name.trim()) {
      setError(t("core.profile.nameRequired"));
      return;
    }
    setBusy(true);
    setError(null);
    const res = await saveProfile({ name, first_name: firstName, last_name: lastName, email, description: bio, url });
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? t("core.saveFailed"));
      return;
    }
    onSaved({ ...profile, name: name.trim(), firstName, lastName, email, url, description: bio, initials: initialsOf(name) });
  };

  return (
    <Dialog
      title={t("core.profile.edit")}
      sub={t("core.profile.editSub")}
      onClose={onClose}
      locked={busy}
      width={820}
      footer={
        <span className={css({ marginLeft: "auto", display: "flex", gap: "8px" })}>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {t("action.cancel")}
          </Button>
          <Button type="submit" form="profile-form" variant="primary" disabled={busy}>
            {busy ? t("status.saving") : t("action.saveChanges")}
          </Button>
        </span>
      }
    >
      <form
        id="profile-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className={css({ display: "flex", flexDirection: "column", gap: "16px" })}
      >
        {error ? (
          <p role="alert" className={css({ margin: 0, padding: "10px 12px", borderRadius: "12px", fontSize: "13px" })} style={{ color: ac.danger, background: ac.dangerTint }}>
            {error}
          </p>
        ) : null}
        <div className={css({ display: "grid", gap: "18px", "@media (min-width: 700px)": { gridTemplateColumns: "150px minmax(0, 1fr)", gap: "24px", alignItems: "start" } })}>
          <div className={css({ display: "flex", flexDirection: "column", alignItems: "center", gap: "8px" })}>
            <button
              type="button"
              onClick={onChoosePicture}
              disabled={avatarBusy}
              aria-label={avatar ? t("core.profile.changeYourPicture") : t("core.profile.addAPicture")}
              className={css({ position: "relative", width: "120px", height: "120px", padding: 0, border: 0, borderRadius: "999px", overflow: "hidden", cursor: "pointer", display: "grid", placeItems: "center", color: "#ffffff", _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "3px" } })}
              style={{ background: BRAND_GRADIENT }}
            >
              {avatar?.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- WP media URLs aren't in next/image's remotePatterns
                <img src={avatar.url} alt="" className={css({ width: "100%", height: "100%", objectFit: "cover" })} />
              ) : (
                <span className={css({ fontSize: "36px", fontWeight: 600 })}>{profile.initials}</span>
              )}
              {avatarBusy ? (
                <span className={css({ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "rgba(0,0,0,0.5)" })}>
                  <Spinner size={22} />
                </span>
              ) : null}
            </button>
            <TextButton size="sm" onClick={onChoosePicture} disabled={avatarBusy}>
              {avatar ? t("action.changePicture") : t("core.profile.addPicture")}
            </TextButton>
            {avatar ? (
              <TextButton tone="muted" size="sm" onClick={onRemovePicture} disabled={avatarBusy}>
                {t("action.remove")}
              </TextButton>
            ) : null}
          </div>

          <div className={css({ display: "flex", flexDirection: "column", gap: "14px", minWidth: 0 })}>
            <Field label={t("account.displayName")} required>
              <Input value={name} onChange={(e) => setName(e.target.value)} />
            </Field>
            <FormGrid>
              <Field label={t("account.firstName")}>
                <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} />
              </Field>
              <Field label={t("account.lastName")}>
                <Input value={lastName} onChange={(e) => setLastName(e.target.value)} />
              </Field>
            </FormGrid>
            <FormGrid>
              <Field label={t("account.email")}>
                <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </Field>
              <Field label={t("core.profile.website")} optional>
                <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
              </Field>
            </FormGrid>
            <Field label={t("account.bio")} optional>
              <Textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={4} placeholder={t("core.profile.bioPlaceholder")} className={css({ lineHeight: 1.7 })} />
            </Field>
          </div>
        </div>
      </form>
    </Dialog>
  );
}

function PasswordDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [pass, setPass] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const t = useT();

  const submit = async () => {
    if (!pass) {
      setError(t("core.profile.passwordRequired"));
      return;
    }
    if (pass !== confirm) {
      setError(t("core.profile.passwordMismatch"));
      return;
    }
    setBusy(true);
    setError(null);
    const res = await saveProfile({ password: pass });
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? t("core.profile.passwordFailed"));
      return;
    }
    onSaved();
  };

  return (
    <Dialog
      title={t("core.profile.changePassword")}
      onClose={onClose}
      locked={busy}
      width={520}
      footer={
        <span className={css({ marginLeft: "auto", display: "flex", gap: "8px" })}>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            {t("action.cancel")}
          </Button>
          <Button type="submit" form="password-form" variant="primary" disabled={busy}>
            {busy ? t("status.saving") : t("core.profile.changePassword")}
          </Button>
        </span>
      }
    >
      <form
        id="password-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
        className={css({ display: "flex", flexDirection: "column", gap: "14px" })}
      >
        {error ? (
          <p role="alert" className={css({ margin: 0, padding: "10px 12px", borderRadius: "12px", fontSize: "13px" })} style={{ color: ac.danger, background: ac.dangerTint }}>
            {error}
          </p>
        ) : null}
        <Field label={t("core.profile.newPassword")}>
          <Input type="password" value={pass} onChange={(e) => setPass(e.target.value)} autoComplete="new-password" />
        </Field>
        <Field label={t("core.profile.confirmPassword")}>
          <Input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
        </Field>
      </form>
    </Dialog>
  );
}

/** "https://www.ams.com.kh/about" -> "ams.com.kh/about"; "" when unset. */
function websiteLabel(url: string): string {
  const u = url.trim();
  if (!u) return "";
  return u.replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/\/$/, "");
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/** The header's dots: a 16px grid of round dots, fading out by the middle
 *  (the same two masks as the program header). */
const DOT_GRID = "radial-gradient(circle, #000 1.6px, transparent 1.9px)";
const DOTS_FADE = "radial-gradient(ellipse 75% 140% at 100% 50%, #000 10%, transparent 72%)";

const metaItem = css({ display: "inline-flex", alignItems: "center", gap: "6px", minWidth: 0, overflowWrap: "anywhere" });
const metaLink = css({ color: "inherit", textDecoration: "none", _pointerHover: { color: "#ffffff", textDecoration: "underline", textUnderlineOffset: "2px" } });
