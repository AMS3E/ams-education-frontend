"use client";

import { useState } from "react";
import { css } from "@/styled-system/css";
import { ac } from "./tokens";
import { PageHeader, FormCard, FormGrid, Field, Input, SaveBar, SkelTile, Select, type SaveMessage } from "./ui";
import MediaPicker from "./MediaPicker";
import type { SiteSettings } from "@/lib/admin/settings";
import type { CategoryNode } from "@/lib/admin/categories";
import type { ProgramItem } from "@/lib/admin/programs";
import type { FeaturedConfig } from "@/lib/admin/featured";
import { saveSettings, saveFeaturedProgram } from "@/lib/admin/screen-actions";
import { useT } from "./i18n";


export default function SettingsForm({
  settings,
  categories,
  programs,
  featured,
}: {
  settings: SiteSettings;
  categories: CategoryNode[];
  programs: ProgramItem[];
  featured: FeaturedConfig | null;
}) {
  const [title, setTitle] = useState(settings.title);
  const [description, setDescription] = useState(settings.description);
  const [timezone, setTimezone] = useState(settings.timezone);
  const [dateFormat, setDateFormat] = useState(settings.dateFormat);
  const [defaultCategory, setDefaultCategory] = useState(String(settings.defaultCategory));
  const [postsPerPage, setPostsPerPage] = useState(String(settings.postsPerPage));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<SaveMessage | null>(null);
  const t = useT();
  // "Managed under {place}.": the place is drawn in the text colour.
  const [managedBefore, managedAfter = ""] = t("core.settings.managedUnder").split("{place}");

  const save = async () => {
    setBusy(true);
    setMsg(null);
    const res = await saveSettings({
      title,
      description,
      timezone,
      date_format: dateFormat,
      default_category: Number(defaultCategory) || undefined,
      posts_per_page: Number(postsPerPage) || undefined,
    });
    setBusy(false);
    setMsg(res.ok ? { kind: "ok", text: t("status.saved") } : { kind: "err", text: res.error ?? t("core.saveFailed") });
  };


  return (
    <div className={css({ maxWidth: "760px" })}>
      <PageHeader trail={[{ label: t("core.settings.trailSite") }, { label: t("nav.settings") }]} title={t("nav.settings")} sub={t("core.settings.sub")} />

      <div className={css({ display: "flex", flexDirection: "column", gap: "16px", marginTop: "20px" })}>
        <FormCard title={t("core.settings.general")} sub={t("core.settings.generalSub")}>
          <div className={css({ display: "flex", flexDirection: "column", gap: "16px" })}>
            <Field label={t("core.settings.siteTitle")}>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label={t("core.settings.tagline")}>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} />
            </Field>
            <FormGrid>
              <Field label={t("core.settings.timezone")}>
                <Input value={timezone} onChange={(e) => setTimezone(e.target.value)} />
              </Field>
              <Field label={t("core.settings.dateFormat")}>
                <Input value={dateFormat} onChange={(e) => setDateFormat(e.target.value)} />
              </Field>
            </FormGrid>
          </div>
        </FormCard>

        <FormCard title={t("core.settings.content")} sub={t("core.settings.contentSub")}>
          <FormGrid>
            <Field label={t("core.settings.defaultCategory")}>
              <Select value={defaultCategory} onChange={(e) => setDefaultCategory(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {"— ".repeat(c.depth)}
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("core.settings.postsPerPage")}>
              <Input type="number" min={1} max={100} value={postsPerPage} onChange={(e) => setPostsPerPage(e.target.value)} />
            </Field>
          </FormGrid>
        </FormCard>

        <FeaturedProgramCard programs={programs} featured={featured} />

        <FormCard title={t("core.settings.taxonomies")} sub={t("core.settings.taxonomiesSub")}>
          <p className={css({ fontSize: "13px", lineHeight: 1.7, margin: 0 })} style={{ color: ac.muted }}>
            {managedBefore}
            <span style={{ color: ac.text, fontWeight: 500 }}>
              {t("nav.articles")} → {t("common.categories")} / {t("common.tags")}
            </span>
            {managedAfter}
          </p>
        </FormCard>

        <SaveBar busy={busy} onSave={() => void save()} message={msg} />
      </div>
    </div>
  );
}

// --- featured program (homepage banner) -------------------------------------

// The homepage's wide video banner: which published movie, and (optionally)
// override artwork behind it. Saves through the plugin's write endpoint
// (v1.7.4) with its own button — banner changes shouldn't ride along with
// unrelated site-settings edits. `featured` is null when the read failed
// (e.g. plugin not yet updated); the card then explains instead of guessing.
function FeaturedProgramCard({ programs, featured }: { programs: ProgramItem[]; featured: FeaturedConfig | null }) {
  const movies = programs.filter((p) => p.type === "Movie" && p.status === "publish");
  const [movieId, setMovieId] = useState(featured?.movieId ?? 0);
  const [bgId, setBgId] = useState(featured?.bgImageId ?? 0);
  const [bgThumb, setBgThumb] = useState("");
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<SaveMessage | null>(null);
  const t = useT();

  const save = async () => {
    setBusy(true);
    setMsg(null);
    const res = await saveFeaturedProgram(movieId, bgId);
    setBusy(false);
    setMsg(res.ok ? { kind: "ok", text: t("core.settings.bannerSaved") } : { kind: "err", text: res.error ?? t("core.saveFailed") });
  };

  const preview = bgThumb || featured?.coverUrl || "";

  return (
    <FormCard title={t("core.settings.featured")} sub={t("core.settings.featuredSub")}>
      {featured === null ? (
        <p className={css({ fontSize: "13px", lineHeight: 1.7, margin: 0 })} style={{ color: ac.muted }}>
          {t("core.settings.featuredUnreadable")}
        </p>
      ) : (
        <div className={css({ display: "flex", flexDirection: "column", gap: "16px" })}>
          <div className={css({ display: "grid", gridTemplateColumns: "1fr 220px", gap: "16px", alignItems: "start", "@media (max-width: 560px)": { gridTemplateColumns: "1fr" } })}>
            <Field label={t("common.program")} hint={t("core.settings.programHint")}>
              <Select value={String(movieId)} onChange={(e) => setMovieId(Number(e.target.value) || 0)}>
                <option value="0">{t("core.settings.noBanner")}</option>
                {movies.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </Select>
            </Field>
            <div>
              <div className={css({ fontSize: "12.5px", fontWeight: 500, marginBottom: "6px" })} style={{ color: ac.sub }}>
                {t("core.settings.bannerArt")}
              </div>
              <button
                type="button"
                onClick={() => setPicking(true)}
                className={css({
                  width: "100%",
                  borderRadius: "12px",
                  padding: "8px",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  border: 0,
                  fontFamily: "inherit",
                  cursor: "pointer",
                  textAlign: "left",
                  background: "var(--colors-admin-fill)",
                  color: "var(--colors-admin-sub)",
                  transition: "background-color token(durations.adminFast) ease",
                  _pointerHover: { background: "var(--colors-admin-fill-hover)" },
                  _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
                })}
              >
                {preview ? (
                  // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail from the S3 host
                  <img src={preview} alt="" style={{ width: 96, height: 28, flex: "none", objectFit: "cover", borderRadius: 6 }} />
                ) : (
                  <SkelTile radius="6px" style={{ width: 96, height: 28, flex: "none" }} />
                )}
                <span className={css({ fontSize: "11.5px", lineHeight: 1.5 })}>
                  {bgId ? t("core.settings.bannerReplace", { id: bgId }) : t("core.settings.bannerOverride")}
                </span>
              </button>
            </div>
          </div>
          <SaveBar busy={busy} onSave={() => void save()} message={msg} label={t("core.settings.saveBanner")} />
        </div>
      )}
      {picking ? (
        <MediaPicker
          title={t("core.settings.bannerPickerTitle")}
          onClose={() => setPicking(false)}
          onPick={(m) => {
            setBgId(m.id);
            setBgThumb(m.thumb);
            setPicking(false);
          }}
        />
      ) : null}
    </FormCard>
  );
}
