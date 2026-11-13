"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { css, cx } from "@/styled-system/css";
import { ac } from "./tokens";
import { ADMIN_FONT_STACK, adminFont } from "./font";
import { Icon } from "./icons";
import { browseMedia } from "@/lib/admin/editor-actions";
import { conversionSource, uploadImageFile } from "./upload-client";
import type { MediaItem, MediaListResult } from "@/lib/admin/media";
import { Button, IconButton, Segmented, buttonClass, EmptyState, AddTile, PictureLabel, FrostedBar } from "./ui";
import { SearchInput } from "./Dropdown";
import { useI18n } from "./i18n";
import type { MessageKey } from "@/lib/i18n";

// Modal media picker shared by the article editor (featured image, the Image /
// Gallery / Video / Audio blocks via media-upload-bridge), the program editor
// (poster / backdrop), menus and settings. Browses the library (search-first —
// it holds 115k items) and can upload a new file.
//
// 2026-11-11 restyle (owner: "like the Media page"): a wall of square tiles
// 4px apart in a rounded panel, the name and size on a frosted bar on hover,
// a round search box, and pages of WHOLE ROWS (the column count is measured,
// the page size rounded up to fill the last row). Gallery's multi-select keeps
// its numbered picks (click order = gallery order) with a teal ring, and a
// footer reading "3 selected · Clear · Insert 3 images".
// Selection hands back ids + URLs — the caller stores the id in its own
// state and writes it on its own save; nothing is written from here except an
// upload, which only ADDS a library item.
export interface PickedMedia {
  id: number;
  thumb: string;
  /** Full-size source URL — what the body editor embeds. */
  url: string;
  alt: string;
  /** Carried for the block editor's media shape (see media-upload-bridge).
   *  Optional so the two original callers keep compiling unchanged. */
  title?: string;
  mime?: string;
  type?: string;
}

export type MediaKind = "image" | "video" | "audio";

/** Grid-tile noun per kind, for the search placeholder and empty state. */
const KIND_NOUN: Record<MediaKind | "all", MessageKey> = {
  image: "core.picker.noun.image",
  video: "core.picker.noun.video",
  audio: "core.picker.noun.audio",
  all: "core.picker.noun.all",
};

/** The type switch's tab names (and a tile's kind word). */
const KIND_LABEL: Record<MediaKind | "all", MessageKey> = {
  image: "core.picker.kind.image",
  video: "core.picker.kind.video",
  audio: "core.picker.kind.audio",
  all: "core.picker.kind.all",
};

export default function MediaPicker({
  title: titleProp,
  multiple = false,
  kinds = ["image"],
  onPick,
  onPickMany,
  onClose,
}: {
  title?: string;
  /** Multi-select, for the gallery block. Off by default, so the featured-image
   *  and menu-icon callers behave exactly as before. */
  multiple?: boolean;
  /** Which media types this caller can actually USE. One kind locks the picker
   *  to it (no tab strip); several show a tab per kind plus "all". Defaults to
   *  image-only, so the featured-image / poster / menu-icon callers can no
   *  longer hand back an mp3 the way they could when every dialog showed all
   *  four tabs. The block bridge passes each block's own `allowedTypes`. */
  kinds?: MediaKind[];
  onPick: (m: PickedMedia) => void;
  /** Required when `multiple` — receives the whole selection, in click order. */
  onPickMany?: (list: PickedMedia[]) => void;
  onClose: () => void;
}) {
  const { t, intl, locale } = useI18n();
  const title = titleProp ?? t("core.picker.chooseImage");
  const [result, setResult] = useState<MediaListResult | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [uploading, setUploading] = useState(false);
  // Source format while an image is being re-encoded to WebP ("JPEG"). The
  // picker closes on success, so the in-progress label is its only indicator.
  const [converting, setConverting] = useState<string | null>(null);
  const [uploadErr, setUploadErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  // Multi-select keeps the picked ITEMS, not ids: the caller needs urls, and a
  // selection survives paging away from the page it was made on.
  const [picked, setPicked] = useState<PickedMedia[]>([]);
  // The library is 115k items and overwhelmingly images; "all" exists because
  // the file block accepts anything, not because anyone browses that way.
  // There is deliberately NO date filter: neither read path takes a date range,
  // so it would mean a REST param, a fast.php resource change and another
  // plugin upload — not worth a deploy round trip for a search-first dialog.
  const locked = kinds.length === 1 ? kinds[0] : null;
  const [kind, setKind] = useState<MediaKind | "all">(locked ?? "all");

  // Columns of the grid, measured on the scroll area's content box (the same
  // sum as the grid's auto-fill: 150px tracks, 4px gaps), so a page is whole
  // rows: 28 at 7 columns, 24 at 6 or 8. 0 = not measured yet.
  const areaRef = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(0);
  const onArea = useEffectEvent((w: number) => setCols(Math.max(1, Math.floor((w + TILE_GAP) / (TILE_MIN + TILE_GAP)))));
  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => onArea(entries[0].contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const perPage = cols > 0 ? cols * Math.ceil(TARGET_PER_PAGE / cols) : 0;

  // Debounced browse: search resets to page 1; page changes fetch directly.
  // All state updates happen inside the timer callback (never synchronously in
  // the effect body — react-hooks/set-state-in-effect). Waits for the column
  // count, so a page is never fetched twice.
  useEffect(() => {
    if (!perPage) return;
    let stale = false;
    const t = setTimeout(async () => {
      setLoading(true);
      // A thrown action must land in the failed state, never spin forever.
      const res = await browseMedia({
        page,
        perPage,
        search: search.trim() || undefined,
        mediaType: kind === "all" ? undefined : kind,
      }).catch(() => null);
      if (stale) return;
      setResult(res);
      setFailed(res === null);
      setLoading(false);
    }, search ? 350 : 0);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [search, page, kind, perPage]);

  // Esc closes, as every other dialog in the admin does. Listener, not state,
  // so nothing is set during the effect body.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const upload = async (file: File) => {
    setUploading(true);
    setConverting(conversionSource(file));
    setUploadErr(null);
    const res = await uploadImageFile(file, t); // never throws
    setUploading(false);
    setConverting(null);
    if (!res.ok || !res.id) {
      setUploadErr(res.error ?? t("core.upload.failed"));
      return;
    }
    // Real mime/type, so a video uploaded inside a Video block's dialog reaches
    // the block as a video, not the bridge's "image" default.
    onPick({ id: res.id, thumb: res.thumb ?? "", url: res.url ?? res.thumb ?? "", alt: "", title: file.name, mime: file.type, type: file.type.split("/")[0] || "file" });
  };

  const items = result?.items ?? [];
  // Plain squares fill an unfinished last row (the last page), the last of
  // them an Upload tile, so the wall ends in a straight edge.
  const empty = cols > 0 && items.length > 0 ? (cols - (items.length % cols)) % cols : 0;

  const toPicked = (m: MediaItem): PickedMedia => ({
    id: m.id,
    thumb: m.thumb,
    url: m.url || m.thumb,
    alt: m.alt,
    title: m.title,
    mime: m.mime,
    type: m.type,
  });

  const toggle = (m: PickedMedia) =>
    setPicked((prev) => (prev.some((p) => p.id === m.id) ? prev.filter((p) => p.id !== m.id) : [...prev, m]));

  const noun = t(KIND_NOUN[kind]);

  // A PORTAL into <body>, for the same reason Dropdown's menu is one: this
  // dialog is mounted WHEREVER its opener lives, and one of those openers is
  // the media-upload bridge, which renders it INSIDE the Gutenberg image block
  // — deep in a block list whose selected-block wrappers are their own little
  // stacking contexts. Trapped in there, z-index 1000050 is compared inside a
  // layer worth ~20, and the block's contextual toolbar (a WordPress popover,
  // portal'd to <body> at 1000000+) painted straight across the dialog.
  // Nothing drawn OVER the page can be laid out INSIDE it.
  //
  // Escaping the admin shell also escapes the div that declares --font-admin,
  // so the variable is re-declared here and the stack named explicitly — the
  // same fix the Dropdown menu needed, and why the modal does not fall back to
  // Battambang for its Latin UI text.
  const overlay = (
    <div
      // z-index has to clear the ARTICLE EDITOR'S BAND, which sits at 1000001
      // because it in turn has to beat WordPress's own popover layer (1000000).
      // At the old value of 100 this modal opened UNDERNEATH that band: the
      // search box, the type filters and the Upload button were all covered by
      // a strip of editor toolbar. A modal outranks a sticky toolbar — always.
      className={cx(adminFont.variable, css({ position: "fixed", inset: 0, zIndex: 1000050, display: "flex", alignItems: "center", justifyContent: "center", padding: "32px", animation: "adminFadeIn token(durations.adminBase) ease", "@media (max-width: 640px)": { padding: "12px" } }))}
      style={{ background: ac.overlay, fontFamily: ADMIN_FONT_STACK }}
      // A portal, outside the admin root's lang: restate it for [lang=km] styles.
      lang={locale}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-label={title}
        data-form
        onClick={(e) => e.stopPropagation()}
        className={css({ width: "min(1180px, 100%)", height: "min(800px, 90vh)", display: "flex", flexDirection: "column", borderRadius: "14px", overflow: "hidden", animation: "adminPopIn 200ms token(easings.adminOut)", _motionReduce: { animation: "adminFadeIn token(durations.adminBase) ease" } })}
        style={{ background: ac.surface, boxShadow: ac.shadowMd, color: ac.text }}
      >
        {/* Header: title, the round search, the type switch, Upload, × */}
        <div className={css({ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "10px 12px", padding: "16px 16px 12px 22px" })}>
          <span className={css({ fontSize: "17px", fontWeight: 600, letterSpacing: "-0.01em", marginRight: "4px", "[lang=km] &": { letterSpacing: 0 } })}>{title}</span>
          <div className={css({ display: "flex", flex: "1 1 260px", maxWidth: "380px", minWidth: 0 })}>
            <SearchInput
              round
              autoFocus
              height={40}
              value={search}
              onValueChange={(v) => {
                setSearch(v);
                setPage(1);
              }}
              ariaLabel={t("core.picker.searchAria", { noun })}
              placeholder={result ? t("core.picker.searchCount", { count: result.total.toLocaleString(intl), noun }) : t("core.picker.searchPlain", { noun })}
            />
          </div>
          {/* Type switch. A single-kind caller gets none — nothing to switch to. */}
          {locked ? null : (
            <Segmented
              ariaLabel={t("core.picker.fileType")}
              value={kind}
              onChange={(k) => {
                setKind(k);
                setPage(1);
              }}
              options={([...kinds, "all"] as const).map((k) => ({ value: k as MediaKind | "all", label: t(KIND_LABEL[k]) }))}
            />
          )}
          <span className={css({ flex: 1 })} />
          <label className={cx(buttonClass("primary"), css({ flex: "none", cursor: "pointer" }))} style={{ opacity: uploading ? 0.7 : 1 }}>
            <Icon name="upload" size={16} strokeWidth={2} />
            {uploading ? (converting ? t("core.upload.converting", { format: converting }) : t("core.upload.uploading")) : t("action.upload")}
            <input
              ref={fileRef}
              type="file"
              // Match the active tab, so the OS file dialog pre-filters to what
              // this caller can actually use.
              accept={kind === "all" ? "image/*,video/*,audio/*" : `${kind}/*`}
              disabled={uploading}
              className={css({ display: "none" })}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void upload(f);
                e.target.value = "";
              }}
            />
          </label>
          <IconButton name="x" label={t("action.close")} onClick={onClose} />
        </div>

        {uploadErr ? (
          <div className={css({ margin: "0 16px 8px", padding: "10px 14px", borderRadius: "12px", fontSize: "13px" })} style={{ color: ac.danger, background: ac.dangerTint }} role="alert">
            {uploadErr}
          </div>
        ) : null}

        {/* The wall: square tiles 4px apart in a rounded panel, scrolling. */}
        <div ref={areaRef} className={css({ flex: 1, minHeight: 0, overflowY: "auto", overscrollBehavior: "contain", padding: "0 16px 16px" })}>
          {failed ? (
            <EmptyState icon="media" title={t("core.picker.loadFailed")} body={t("core.picker.loadFailedBody")} />
          ) : !result ? (
            <div className={wallClass} aria-busy>
              {Array.from({ length: Math.max(cols, 6) * 4 }, (_, i) => (
                <div key={i} style={{ aspectRatio: "1 / 1", background: i % 2 ? ac.fill : ac.skeleton }} />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState icon="search" title={t("core.picker.noMatch", { noun })} body={t("core.picker.noMatchBody")} />
          ) : (
            <div className={wallClass} style={{ opacity: loading ? 0.55 : 1, transition: "opacity .15s" }}>
              {items.map((m: MediaItem) => {
                const pick = toPicked(m);
                const order = picked.findIndex((p) => p.id === m.id);
                return (
                  <PickTile
                    key={m.id}
                    m={m}
                    order={multiple ? order : -1}
                    onClick={() => (multiple ? toggle(pick) : onPick(pick))}
                    pressable={multiple}
                  />
                );
              })}
              {Array.from({ length: empty }, (_, k) =>
                k === empty - 1 ? (
                  <AddTile key="upload" icon="upload" label={t("action.upload")} disabled={uploading} onClick={() => fileRef.current?.click()} className={css({ aspectRatio: "1 / 1" })} />
                ) : (
                  <div key={`fill-${k}`} aria-hidden style={{ aspectRatio: "1 / 1", background: ac.fill }} />
                ),
              )}
            </div>
          )}
        </div>

        {/* Footer: the pager, and Gallery's selection bar. */}
        <div className={css({ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "10px", padding: "12px 16px 14px 22px" })} style={{ borderTop: `1px solid ${ac.rowLine}` }}>
          <span className={css({ fontSize: "13px", fontVariantNumeric: "tabular-nums" })} style={{ color: ac.muted }}>
            {result ? t("core.pager.pageOf", { page: result.page.toLocaleString(intl), total: Math.max(1, result.totalPages).toLocaleString(intl) }) : ""}
          </span>
          <span className={css({ display: "inline-flex", gap: "4px" })}>
            <IconButton name="chevronLeft" label={t("core.pager.previous")} size="sm" disabled={loading || page <= 1} onClick={() => setPage((p) => p - 1)} />
            <IconButton name="chevronRight" label={t("core.pager.next")} size="sm" disabled={loading || !result || page >= result.totalPages} onClick={() => setPage((p) => p + 1)} />
          </span>
          <span className={css({ flex: 1 })} />
          {multiple ? (
            <>
              {picked.length > 0 ? (
                // Which images, in what order, with a way out of a misclick
                // that does not mean starting over.
                <span className={css({ display: "inline-flex", alignItems: "center", gap: "4px", fontSize: "14px", fontVariantNumeric: "tabular-nums" })} style={{ color: ac.sub }}>
                  {t("core.picker.selected", { count: picked.length })}
                  <Button variant="ghost" size="sm" onClick={() => setPicked([])}>
                    {t("core.clear")}
                  </Button>
                </span>
              ) : (
                <span className={css({ fontSize: "13px" })} style={{ color: ac.muted }}>
                  {t("core.picker.orderHint")}
                </span>
              )}
              <Button variant="primary" disabled={picked.length === 0} onClick={() => onPickMany?.(picked)}>
                {picked.length === 0
                  ? t("core.picker.insert")
                  : t(picked.length === 1 ? "core.picker.insertOne" : "core.picker.insertMany", { count: picked.length })}
              </Button>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined" ? createPortal(overlay, document.body) : overlay;
}

const TILE_MIN = 150;
const TILE_GAP = 4;
/** About this many a page; rounded UP to whole rows (see `cols`). */
const TARGET_PER_PAGE = 24;

// Keep in step with TILE_MIN / TILE_GAP (Panda needs the literals here). The
// rounded panel clips the corner tiles, like the Media page's wall.
const wallClass = css({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
  gap: "4px",
  borderRadius: "16px",
  overflow: "hidden",
  isolation: "isolate",
});

/** One square: the picture (or a video's first frame, or an icon card), the
 *  frosted name bar on hover, and — in Gallery's multi-select — the teal ring
 *  and the pick NUMBER (not a tick: gallery order is the order you clicked,
 *  the one thing a tick cannot show). */
function PickTile({ m, order, onClick, pressable }: { m: MediaItem; order: number; onClick: () => void; pressable: boolean }) {
  const { t } = useI18n();
  const meta = [m.type === "image" ? m.dims : m.type === "video" ? t("core.picker.kind.video") : m.type === "audio" ? t("core.picker.kind.audio") : "", m.date].filter(Boolean).join(" · ");
  const on = order >= 0;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressable ? on : undefined}
      aria-label={`${m.title}${meta ? `, ${meta}` : ""}${on ? t("core.picker.pickedNth", { n: order + 1 }) : ""}`}
      className={css({
        position: "relative",
        display: "block",
        width: "100%",
        minWidth: 0,
        aspectRatio: "1 / 1",
        padding: 0,
        border: 0,
        overflow: "hidden",
        cursor: "pointer",
        font: "inherit",
        color: "inherit",
        textAlign: "left",
        _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-2px" },
        "& [data-bar]": { opacity: 0, transform: "translateY(6px)", transition: "opacity token(durations.adminFast) ease, transform 250ms token(easings.adminOut)" },
        _pointerHover: { "& [data-bar]": { opacity: 1, transform: "none" } },
        "&:focus-visible [data-bar]": { opacity: 1, transform: "none" },
        "@media (hover: none)": { "& [data-bar]": { opacity: 1, transform: "none" } },
        _motionSafe: { _pointerHover: { "& [data-art]": { transform: "scale(1.04)" } } },
        // Picked: a teal ring INSIDE the square (outside, it would sit in the
        // 4px gap and touch the neighbours).
        "&[data-on]::after": { content: '""', position: "absolute", inset: 0, boxShadow: "inset 0 0 0 3px var(--colors-admin-accent)", pointerEvents: "none" },
      })}
      data-on={on ? "" : undefined}
      style={{ background: m.type === "image" && m.thumb ? ac.surface3 : ac.fill }}
    >
      {m.type === "image" && m.thumb ? (
        // eslint-disable-next-line @next/next/no-img-element -- admin thumbnails from the S3 host
        <img data-art src={m.thumb} alt={m.alt || m.title} loading="lazy" className={css({ width: "100%", height: "100%", objectFit: "cover", display: "block", transition: "transform 400ms token(easings.adminOut)" })} />
      ) : m.type === "video" && m.url ? (
        <>
          {/* First frame as the thumbnail — same trick as the Media grid
              (preload metadata + #t=0.1 for Safari). */}
          <video data-art src={`${m.url}#t=0.1`} preload="metadata" muted playsInline className={css({ width: "100%", height: "100%", objectFit: "cover", display: "block", pointerEvents: "none", transition: "transform 400ms token(easings.adminOut)" })} />
          <PictureLabel icon="play" className={css({ position: "absolute", left: "8px", top: "8px" })} />
        </>
      ) : (
        // Audio/files have no visual at all — an icon card is the only honest
        // tile (`thumb` falls back to the FILE itself, which an <img> renders
        // as the broken-image glyph). The name is on the bar, always shown.
        <span className={css({ display: "grid", placeItems: "center", width: "100%", height: "100%" })}>
          <Icon name={m.type === "audio" ? "music" : "media"} size={28} strokeWidth={1.6} style={{ color: ac.muted }} />
        </span>
      )}
      {on ? (
        <span
          aria-hidden
          className={css({ position: "absolute", top: "8px", right: "8px", minWidth: "26px", height: "26px", padding: "0 7px", borderRadius: "999px", display: "grid", placeItems: "center", fontSize: "13px", fontWeight: 700, color: "var(--colors-admin-accent-fg)", boxShadow: "0 2px 6px rgba(0,0,0,0.25)" })}
          style={{ background: "var(--colors-admin-accent)" }}
        >
          {order + 1}
        </span>
      ) : null}
      <FrostedBar
        data-bar
        className={css({ display: "grid", gap: "1px", padding: "30px 10px 8px", pointerEvents: "none" })}
        style={{ ...(m.type !== "image" && m.type !== "video" ? { opacity: 1, transform: "none" } : null) }}
      >
        <span className={css({ fontSize: "12.5px", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>{m.title}</span>
        {meta ? <span className={css({ fontSize: "11px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontVariantNumeric: "tabular-nums", opacity: 0.85 })}>{meta}</span> : null}
      </FrostedBar>
    </button>
  );
}
