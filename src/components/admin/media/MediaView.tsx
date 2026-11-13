"use client";

import { useRouter, usePathname } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { css } from "@/styled-system/css";
import { ac } from "../tokens";
import { Icon } from "../icons";
import { SearchInput } from "../Dropdown";
import { Surface, PageHeader, Button, buttonClass, IconButton, Textarea, EmptyState, Segmented, SavedPill, PictureButton, PictureLabel, Spinner, AddTile, FrostedBar, DeleteButton } from "../ui";
import Lightbox from "../Lightbox";
import { Bar, SkeletonKeyframes } from "../Skeleton";
import RefreshButton from "../RefreshButton";
import Dialog from "../Dialog";
import type { MediaItem, MediaListResult } from "@/lib/admin/media";
import { saveMediaAlt, deleteMedia } from "@/lib/admin/screen-actions";
import { conversionSource, convertedNote, uploadImageFile } from "../upload-client";
import { useI18n, useT } from "../i18n";

/* -------------------------------------------------------------------------- *
 * Media (2026-11-05 redesign, same family as Categories and Tags).
 *
 *  - Tools row: a capsule with the type switch (All · Images · Videos ·
 *    Audio) and search; "Upload" at the right of the row (like New article).
 *  - The grid: 48 per page, ~160px tiles, readable names.
 *  - UPLOAD is a dialog (owner, 2026-11-11): the Upload button opens it (the
 *    drop area and this visit's queue), and dropping files anywhere opens it
 *    too, so the progress shows. Until then the grid has the full width; the
 *    upload area used to sit in the side panel at rest.
 *  - A 320px SIDE PANEL, only while a tile is picked: that file's preview,
 *    details, alt text (saves on its own), Copy address, Open original,
 *    Delete. Clicking the next tile just swaps it; × closes it and the grid
 *    takes the width back.
 *  - DRAG AND DROP (owner's yes, 2026-11-05): drop one or many files anywhere
 *    on the screen. They go up ONE AFTER ANOTHER through the same route as
 *    the button (/api/admin/upload — images still become WebP inside 2560px).
 *
 * Delete is optimistic (the tile goes at once, back with the reason if
 * WordPress refuses) and PERMANENT: attachments have no Trash over REST.
 * -------------------------------------------------------------------------- */

const ACCEPT = "image/*,video/*,audio/*";

interface Query {
  search: string;
  type: string;
  page: number;
}

/** One file in the upload queue. */
interface QueueItem {
  key: number;
  name: string;
  status: "waiting" | "uploading" | "done" | "error";
  /** "Converting JPEG to WebP…" while uploading; the result note after. */
  note: string | null;
  error: string | null;
}

const sectionLabel = css({ fontSize: "13px", fontWeight: 500, marginBottom: "6px" });

export default function MediaView({
  result,
  loading,
  fetching,
  error,
  fetchedAt,
  refreshing,
  onRefresh,
  onMutated,
  query,
  perPage,
  onColumns,
}: {
  result: MediaListResult;
  /** First-ever load (nothing cached): the grid renders skeleton tiles. */
  loading: boolean;
  /** Any in-flight fetch (page turn, background refetch): tiles dim slightly. */
  fetching: boolean;
  error: boolean;
  fetchedAt: number | undefined;
  refreshing: boolean;
  onRefresh: () => void;
  /** Refetch the media after an upload / alt save / delete. */
  onMutated: () => Promise<unknown>;
  query: Query;
  perPage: number;
  /** How many tiles fit in a row, so the screen can ask for whole rows. */
  onColumns: (cols: number) => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { t, intl } = useI18n();
  const num = (n: number) => n.toLocaleString(intl);
  const TYPES: { value: string; label: string }[] = [
    { value: "", label: t("programs.mediaAll") },
    { value: "image", label: t("programs.mediaImages") },
    { value: "video", label: t("programs.mediaVideos") },
    { value: "audio", label: t("programs.mediaAudio") },
  ];
  // The picked file itself, so it stays in the panel while you page away.
  const [picked, setPicked] = useState<MediaItem | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);

  // How many tiles fit in a row, for the screen's whole-rows page size. The
  // same sum as the grid's auto-fill (170px tracks, 4px gaps) on the grid's
  // column width, from a ResizeObserver callback. NOT while a file is picked:
  // the side panel narrows the grid, and refetching then would move the file
  // being looked at to another page (the last row may run short instead).
  const gridColRef = useRef<HTMLDivElement>(null);
  // useEffectEvent: reads the latest `picked` without re-subscribing.
  const reportColumns = useEffectEvent((w: number) => {
    if (picked === null) onColumns(Math.max(1, Math.floor((w + GRID_GAP) / (GRID_MIN + GRID_GAP))));
  });
  useEffect(() => {
    const el = gridColRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => reportColumns(entries[0].contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [hidden, setHidden] = useState<Set<number>>(new Set()); // optimistic deletes
  const [problem, setProblem] = useState<string | null>(null);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [dragging, setDragging] = useState(false);
  const [saved, setSaved] = useState(false);
  const running = useRef(false);
  const pending = useRef<{ key: number; file: File }[]>([]);
  const nextKey = useRef(1);
  const savedTimer = useRef<number | undefined>(undefined);

  const go = (next: Partial<Query>) => {
    const merged = { ...query, page: 1, ...next };
    const p = new URLSearchParams();
    if (merged.search) p.set("q", merged.search);
    if (merged.type) p.set("type", merged.type);
    if (merged.page > 1) p.set("page", String(merged.page));
    const qs = p.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const onSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const v = new FormData(e.currentTarget).get("q");
    go({ search: typeof v === "string" ? v.trim() : "" });
  };

  /* ---- uploads: a queue, one file at a time ---- */

  const patch = (key: number, p: Partial<QueueItem>) => setQueue((q) => q.map((i) => (i.key === key ? { ...i, ...p } : i)));

  const pump = async () => {
    if (running.current) return;
    running.current = true;
    while (pending.current.length) {
      const { key, file } = pending.current.shift()!;
      const from = conversionSource(file);
      patch(key, { status: "uploading", note: from ? t("programs.converting", { from }) : t("programs.uploading") });
      const res = await uploadImageFile(file, t); // never throws
      if (res.ok) {
        patch(key, { status: "done", note: convertedNote(res, t), error: null });
        void onMutated(); // the new tile appears on the next fetch
      } else {
        patch(key, { status: "error", note: null, error: res.error ?? t("programs.uploadFailed") });
      }
    }
    running.current = false;
  };

  const enqueue = (files: FileList | File[]) => {
    const list = Array.from(files).filter((f) => /^(image|video|audio)\//.test(f.type) || !f.type);
    if (!list.length) return;
    setUploadOpen(true); // show the queue
    const items = list.map((file) => ({ key: nextKey.current++, file }));
    pending.current.push(...items);
    setQueue((q) => [...q.filter((i) => i.status !== "done"), ...items.map(({ key, file }) => ({ key, name: file.name, status: "waiting" as const, note: null, error: null }))]);
    void pump();
  };

  // The drop handler reads the latest `enqueue` without re-subscribing.
  const onDropFiles = useEffectEvent((files: FileList) => enqueue(files));

  // Drop files ANYWHERE on the screen. Listeners on the document (a
  // subscription — nothing sets state in the effect body). A depth counter
  // copes with dragenter/dragleave firing for every child element crossed.
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");
    const onEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth++;
      setDragging(true);
    };
    const onOver = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault(); // allow the drop
    };
    const onLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      if (e.dataTransfer?.files?.length) onDropFiles(e.dataTransfer.files);
    };
    document.addEventListener("dragenter", onEnter);
    document.addEventListener("dragover", onOver);
    document.addEventListener("dragleave", onLeave);
    document.addEventListener("drop", onDrop);
    return () => {
      document.removeEventListener("dragenter", onEnter);
      document.removeEventListener("dragover", onOver);
      document.removeEventListener("dragleave", onLeave);
      document.removeEventListener("drop", onDrop);
    };
  }, []);

  const uploadingCount = queue.filter((i) => i.status === "waiting" || i.status === "uploading").length;
  const doneOf = queue.length - uploadingCount;

  /* ---- alt text and delete ---- */

  const showSaved = () => {
    window.clearTimeout(savedTimer.current);
    setSaved(true);
    savedTimer.current = window.setTimeout(() => setSaved(false), 1600);
  };

  const saveAlt = async (item: MediaItem, alt: string): Promise<boolean> => {
    setProblem(null);
    const res = await saveMediaAlt(item.id, alt);
    if (!res.ok) {
      setProblem(res.error ?? t("programs.altFailed"));
      return false;
    }
    showSaved();
    setPicked((p) => (p && p.id === item.id ? { ...p, alt: alt.trim() } : p));
    void onMutated();
    return true;
  };

  const remove = async (item: MediaItem) => {
    setProblem(null);
    setHidden((h) => new Set(h).add(item.id));
    setPicked((p) => (p && p.id === item.id ? null : p));
    const res = await deleteMedia(item.id);
    if (!res.ok) {
      setHidden((h) => {
        const n = new Set(h);
        n.delete(item.id);
        return n;
      });
      setProblem(t("programs.nothingChanged", { error: res.error ?? t("programs.fileDeleteFailed") }));
      return;
    }
    await onMutated();
    setHidden((h) => {
      const n = new Set(h);
      n.delete(item.id);
      return n;
    });
  };

  const items = result.items.filter((m) => !hidden.has(m.id));
  const { total, totalPages } = result;
  const start = total === 0 ? 0 : (query.page - 1) * perPage + 1;
  const end = start === 0 ? 0 : start + result.items.length - 1;
  // The freshest copy of the picked file (its alt text after a save).
  const pickedView = picked ? (result.items.find((m) => m.id === picked.id) ?? picked) : null;

  return (
    <div>
      <PageHeader
        inlineSub
        title={t("common.media")}
        sub={loading ? t("status.loading") : t(query.search || query.type ? "programs.filesMatch" : "programs.filesInLibrary", { count: num(total) })}
        actions={<RefreshButton fetchedAt={fetchedAt} refreshing={refreshing} onRefresh={onRefresh} />}
      />

      {/* Tools row: the capsule at the left, Upload at the right. */}
      <div className={css({ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "12px", marginBottom: "16px" })}>
        <div
          className={css({ display: "inline-flex", flexWrap: "wrap", alignItems: "center", columnGap: "4px", rowGap: "6px", maxWidth: "100%", minWidth: 0, padding: "6px", borderRadius: "26px" })}
          style={{ background: ac.surface, boxShadow: ac.shadowSm }}
        >
          {/* Search leads, wider (owner, 2026-11-11, like Articles; it was
              240px after the type switch). Shrinks on a narrow column. */}
          <form onSubmit={onSearch} role="search" className={css({ display: "flex", width: "360px", maxWidth: "100%", margin: "0 4px 0 0" })}>
            <SearchInput placeholder={t("programs.searchMedia")} name="q" defaultValue={query.search} key={query.search} round height={40} />
          </form>
          <Segmented ariaLabel={t("programs.fileType")} value={query.type} options={TYPES} onChange={(v) => go({ type: v })} />
          {uploadingCount > 0 ? (
            <span aria-live="polite" className={css({ padding: "0 10px", fontSize: "14px", whiteSpace: "nowrap" })} style={{ color: ac.sub }}>
              {t("programs.uploadingNofM", { n: Math.min(doneOf + 1, queue.length), total: queue.length })}
            </span>
          ) : null}
        </div>
        {/* Opens the upload dialog (the file chooser lives in it). */}
        <Button variant="primary" icon="upload" onClick={() => setUploadOpen(true)} className={css({ marginLeft: "auto", flex: "none" })}>
          {t("action.upload")}
        </Button>
      </div>

      <div
        className={css({
          display: "grid",
          gridTemplateColumns: "minmax(0, 1fr)",
          gap: "20px",
          alignItems: "start",
          // The panel's column exists only while a file is picked.
          "&[data-picked]": { "@media (min-width: 1280px)": { gridTemplateColumns: "minmax(0, 1fr) 320px" } },
        })}
        data-picked={pickedView ? "" : undefined}
      >
        {/* The side panel, only for a picked file: sticky beside the grid on
            wide screens, above it below 1280px. */}
        {pickedView ? (
          <div className={css({ order: -1, minWidth: 0, "@media (min-width: 1280px)": { order: 1, position: "sticky", top: "16px" } })}>
            <Surface form className={css({ padding: "20px" })}>
              <MediaPanel key={pickedView.id} item={pickedView} onClose={() => setPicked(null)} onSaveAlt={(alt) => saveAlt(pickedView, alt)} onDelete={() => void remove(pickedView)} />
            </Surface>
          </div>
        ) : null}

        <div ref={gridColRef} className={css({ display: "flex", flexDirection: "column", gap: "16px", minWidth: 0 })}>
          {problem ? (
            <div
              role="alert"
              className={css({ display: "flex", alignItems: "center", gap: "10px", padding: "12px 16px", borderRadius: "16px", fontSize: "14px" })}
              style={{ background: ac.dangerTint, color: ac.danger }}
            >
              <span className={css({ flex: 1 })}>{problem}</span>
              <IconButton name="x" label={t("programs.dismiss")} size="sm" onClick={() => setProblem(null)} />
            </div>
          ) : null}

          {/* overflow hidden: the card's rounded corners clip the corner
              tiles, so the wall of squares sits in a rounded panel like the
              Programs wall. */}
          <Surface className={css({ overflow: "hidden" })}>
            {loading && !error ? (
              <div className={gridClass} aria-busy>
                {Array.from({ length: 21 }, (_, i) => (
                  <div key={i} style={{ aspectRatio: "1 / 1", background: i % 2 ? ac.fill : ac.skeleton }} />
                ))}
                <SkeletonKeyframes />
              </div>
            ) : error ? (
              <EmptyState icon="x" title={t("programs.mediaLoadFailed")} body={t("programs.wpNoAnswer")} />
            ) : items.length === 0 ? (
              <EmptyState
                icon="media"
                title={query.search || query.type ? t("programs.noFilesMatch") : t("programs.noMediaYet")}
                body={query.search || query.type ? t("programs.noFilesBody") : t("programs.noMediaBody")}
                action={query.search || query.type ? <Button onClick={() => go({ search: "", type: "" })}>{t("programs.clearTheFilters")}</Button> : null}
              />
            ) : (
              <TileWall count={items.length} onUpload={() => setUploadOpen(true)} dim={fetching && !loading}>
                {items.map((m) => (
                  <Tile key={m.id} m={m} selected={m.id === pickedView?.id} onSelect={() => setPicked(m)} />
                ))}
              </TileWall>
            )}

            <div
              className={css({ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", padding: "12px 24px", fontSize: "13px", flexWrap: "wrap", fontVariantNumeric: "tabular-nums" })}
              style={{ borderTop: `1px solid ${ac.rowLine}`, color: ac.muted }}
            >
              <span>{loading ? <Bar w={140} h={13} /> : total === 0 ? t("programs.noResults") : t("programs.showingRange", { start: num(start), end: num(end), total: num(total) })}</span>
              <span className={css({ display: "inline-flex", alignItems: "center", gap: "4px" })}>
                <IconButton name="chevronLeft" label={t("programs.prevPage")} size="sm" disabled={query.page <= 1} onClick={() => go({ page: query.page - 1 })} />
                <span className={css({ padding: "0 6px" })} style={{ color: ac.sub }}>
                  {t("programs.pageNofM", { page: num(query.page), pages: num(Math.max(1, totalPages)) })}
                </span>
                <IconButton name="chevronRight" label={t("programs.nextPage")} size="sm" disabled={query.page >= totalPages} onClick={() => go({ page: query.page + 1 })} />
              </span>
            </div>
          </Surface>
        </div>
      </div>

      {/* Drop anywhere: the whole screen says so while files are dragged over it. */}
      {dragging ? (
        <div
          aria-hidden
          className={css({ position: "fixed", inset: 0, zIndex: 900, display: "grid", placeItems: "center", padding: "24px", pointerEvents: "none", animation: "adminFadeIn 150ms ease" })}
          style={{ background: ac.overlay }}
        >
          <div className={css({ display: "grid", justifyItems: "center", gap: "10px", padding: "32px 40px", borderRadius: "24px", textAlign: "center" })} style={{ background: ac.surface, boxShadow: ac.shadowMd }}>
            <span className={css({ width: "52px", height: "52px", borderRadius: "14px", display: "grid", placeItems: "center" })} style={{ background: ac.accentTint, color: ac.accentText }}>
              <Icon name="upload" size={24} strokeWidth={2} />
            </span>
            <div className={css({ fontSize: "17px", fontWeight: 600 })}>{t("programs.dropToUpload")}</div>
            <div className={css({ fontSize: "14px" })} style={{ color: ac.sub }}>
              {t("programs.dropTypes")}
            </div>
          </div>
        </div>
      ) : null}

      {uploadOpen ? (
        // Closing it never stops an upload: the queue keeps going, and the
        // tools row says "Uploading 2 of 5…" meanwhile.
        <Dialog title={t("programs.uploadFiles")} sub={t("programs.uploadSub")} width={520} onClose={() => setUploadOpen(false)}>
          <UploadPanel queue={queue} onFiles={enqueue} onClear={() => setQueue((q) => q.filter((i) => i.status === "waiting" || i.status === "uploading"))} />
        </Dialog>
      ) : null}


      <SavedPill visible={saved} />
    </div>
  );
}

/* A WALL OF SQUARES (owner, 2026-11-11, "like Programs, with a tiny gap"):
 * square tiles 4px apart, the picture filling each, and the name / size /
 * date on a frosted bar that shows on hover (and stays on the picked tile).
 * At rest nothing covers the pictures: many are news graphics with their
 * Khmer caption along the bottom, exactly where an always-on bar would sit.
 * Was: rounded 150px tiles with the name under each, 16px apart. */
const GRID_MIN = 170;
const GRID_GAP = 4;
// Keep in step with GRID_MIN / GRID_GAP (Panda needs the literals here).
const gridClass = css({
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))",
  gap: "4px",
});

/** A tile is a real <button>: the grid is a picker. */
/** The grid of tiles, plus plain squares filling an unfinished last row (48
 *  a page rarely divides by the column count), the last of them an Upload
 *  tile, so the wall always ends in a straight edge, like the Programs wall
 *  (owner, 2026-11-11). The column count is read off the grid itself
 *  (auto-fill decides it by width), from a ResizeObserver callback. */
function TileWall({ count, onUpload, dim, children }: { count: number; onUpload: () => void; dim: boolean; children: React.ReactNode }) {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const [cols, setCols] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setCols(getComputedStyle(el).gridTemplateColumns.split(" ").filter(Boolean).length));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const empty = cols > 0 ? (cols - (count % cols)) % cols : 0;

  return (
    <div ref={ref} className={gridClass} style={{ opacity: dim ? 0.55 : 1, transition: "opacity .15s" }}>
      {children}
      {Array.from({ length: empty }, (_, k) =>
        k === empty - 1 ? (
          <AddTile key="upload" icon="upload" label={t("action.upload")} onClick={onUpload} className={css({ aspectRatio: "1 / 1" })} />
        ) : (
          <div key={`fill-${k}`} aria-hidden style={{ aspectRatio: "1 / 1", background: ac.fill }} />
        ),
      )}
    </div>
  );
}

function Tile({ m, selected, onSelect }: { m: MediaItem; selected: boolean; onSelect: () => void }) {
  const t = useT();
  const meta = [m.type === "image" ? m.dims : m.type === "video" ? t("programs.mediaVideo") : m.type === "audio" ? t("programs.mediaAudio") : "", m.date].filter(Boolean).join(" · ");
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${m.title}${meta ? `, ${meta}` : ""}`}
      onClick={onSelect}
      className={css({
        position: "relative",
        display: "block",
        width: "100%",
        minWidth: 0,
        aspectRatio: "1 / 1",
        padding: 0,
        border: 0,
        overflow: "hidden",
        font: "inherit",
        color: "inherit",
        textAlign: "left",
        cursor: "pointer",
        _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-2px" },
        "& [data-bar]": { opacity: 0, transform: "translateY(6px)", transition: "opacity token(durations.adminFast) ease, transform 250ms token(easings.adminOut)" },
        _pointerHover: { "& [data-bar]": { opacity: 1, transform: "none" } },
        "&:focus-visible [data-bar], &[aria-pressed=true] [data-bar]": { opacity: 1, transform: "none" },
        "@media (hover: none)": { "& [data-bar]": { opacity: 1, transform: "none" } },
        _motionSafe: { _pointerHover: { "& [data-art]": { transform: "scale(1.04)" } } },
        // Picked: a teal ring inside the tile (an outside one would sit in
        // the 4px gap and touch the neighbours).
        "&[aria-pressed=true]::after": { content: '""', position: "absolute", inset: 0, boxShadow: "inset 0 0 0 3px var(--colors-admin-accent)", pointerEvents: "none" },
      })}
      style={{ background: m.type === "image" && m.thumb ? ac.surface3 : ac.fill }}
    >
      {m.type === "image" && m.thumb ? (
        // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail; next/image needs remotePatterns for the S3 host
        <img
          data-art
          src={m.thumb}
          alt={m.alt}
          loading="lazy"
          className={css({ width: "100%", height: "100%", objectFit: "cover", display: "block", transition: "transform 400ms token(easings.adminOut)" })}
        />
      ) : m.type === "video" && m.url ? (
        <>
          {/* No image rendition exists for videos: the tile IS the video.
              preload="metadata" + #t=0.1 paints the first frame (Safari too). */}
          <video data-art src={`${m.url}#t=0.1`} preload="metadata" muted playsInline className={css({ width: "100%", height: "100%", objectFit: "cover", pointerEvents: "none", display: "block", transition: "transform 400ms token(easings.adminOut)" })} />
          <PictureLabel icon="play" className={css({ position: "absolute", left: "8px", top: "8px" })} />
        </>
      ) : (
        <span className={css({ display: "grid", placeItems: "center", width: "100%", height: "100%" })}>
          <Icon name={m.type === "audio" ? "music" : "media"} size={28} strokeWidth={1.6} style={{ color: ac.muted }} />
        </span>
      )}
      {/* The frosted bar: name, then size · date. */}
      <FrostedBar data-bar className={css({ display: "grid", gap: "1px", padding: "34px 10px 9px", pointerEvents: "none" })}>
        <span className={css({ fontSize: "13px", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>{m.title}</span>
        {meta ? (
          <span className={css({ fontSize: "11.5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontVariantNumeric: "tabular-nums", opacity: 0.85 })}>{meta}</span>
        ) : null}
      </FrostedBar>
    </button>
  );
}

/** The upload dialog's body: choose or drop files, and this visit's queue.
 *  The dialog carries the title and the file-type line. */
function UploadPanel({ queue, onFiles, onClear }: { queue: QueueItem[]; onFiles: (f: FileList) => void; onClear: () => void }) {
  const t = useT();
  const finished = queue.some((i) => i.status === "done" || i.status === "error");
  return (
    <div>
      <label
        className={css({
          position: "relative",
          display: "grid",
          justifyItems: "center",
          gap: "8px",
          padding: "36px 16px",
          borderRadius: "16px",
          textAlign: "center",
          cursor: "pointer",
          transition: "background-color token(durations.adminFast) ease",
          background: "var(--colors-admin-fill)",
          _pointerHover: { background: "var(--colors-admin-fill-hover)" },
          _focusWithin: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "2px" },
        })}
      >
        <span className={css({ width: "40px", height: "40px", borderRadius: "12px", display: "grid", placeItems: "center" })} style={{ background: ac.surface, boxShadow: ac.shadowSm, color: ac.sub }}>
          <Icon name="upload" size={18} strokeWidth={2} />
        </span>
        <span className={css({ fontSize: "14px", fontWeight: 500 })}>{t("programs.dropHere")}</span>
        <span className={css({ fontSize: "12.5px", lineHeight: 1.45 })} style={{ color: ac.muted }}>
          {t("programs.dropHereSub")}
        </span>
        <input
          type="file"
          multiple
          accept={ACCEPT}
          className={css({ position: "absolute", width: "1px", height: "1px", opacity: 0, overflow: "hidden" })}
          onChange={(e) => {
            if (e.target.files) onFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </label>

      {queue.length ? (
        <div className={css({ marginTop: "16px", paddingTop: "16px" })} style={{ borderTop: `1px solid ${ac.rowLine}` }}>
          <div className={css({ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px" })}>
            <span className={sectionLabel} style={{ color: ac.sub, marginBottom: 0 }}>
              {t("programs.thisVisit")}
            </span>
            {finished ? (
              <Button size="sm" variant="ghost" onClick={onClear}>
                {t("programs.clear")}
              </Button>
            ) : null}
          </div>
          <ul className={css({ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: "8px" })}>
            {queue.map((i) => (
              <li key={i.key} className={css({ display: "flex", alignItems: "flex-start", gap: "10px", fontSize: "13px" })}>
                <span className={css({ width: "20px", height: "20px", flex: "none", display: "grid", placeItems: "center", marginTop: "1px" })} style={{ color: i.status === "done" ? ac.good : i.status === "error" ? ac.danger : ac.muted }}>
                  {i.status === "done" ? (
                    <Icon name="check" size={16} strokeWidth={2.4} />
                  ) : i.status === "error" ? (
                    <Icon name="x" size={16} strokeWidth={2.4} />
                  ) : i.status === "uploading" ? (
                    <Spinner size={12} />
                  ) : (
                    <span className={css({ width: "6px", height: "6px", borderRadius: "999px", background: "currentColor" })} />
                  )}
                </span>
                <span className={css({ display: "grid", minWidth: 0, flex: 1, lineHeight: 1.4 })}>
                  <span className={css({ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })} title={i.name}>
                    {i.name}
                  </span>
                  <span className={css({ fontSize: "12px" })} style={{ color: i.status === "error" ? ac.danger : ac.muted }}>
                    {i.status === "waiting" ? t("programs.waiting") : i.status === "error" ? i.error : i.note ?? (i.status === "done" ? t("programs.uploaded") : t("programs.uploading"))}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}

/** The panel for one picked file. Keyed per file, so the alt draft starts fresh. */
function MediaPanel({
  item,
  onClose,
  onSaveAlt,
  onDelete,
}: {
  item: MediaItem;
  onClose: () => void;
  onSaveAlt: (alt: string) => Promise<boolean>;
  onDelete: () => void;
}) {
  const t = useT();
  const [alt, setAlt] = useState(item.alt);
  const [copied, setCopied] = useState(false);
  const [viewing, setViewing] = useState(false);
  const lastSaved = useRef(item.alt.trim());
  const canView = item.type === "image" && !!(item.url || item.thumb);

  // Auto-save (house rule): when the field loses focus with a change.
  const commitAlt = async () => {
    const next = alt.trim();
    if (next === lastSaved.current) return;
    const ok = await onSaveAlt(next);
    if (ok) lastSaved.current = next;
    else setAlt(lastSaved.current); // refused: back to what WordPress has
  };

  return (
    <div>
      <div className={css({ display: "flex", alignItems: "flex-start", gap: "8px" })}>
        <h2 className={css({ flex: 1, minWidth: 0, margin: 0, fontSize: "15px", fontWeight: 600, lineHeight: 1.45, overflowWrap: "anywhere" })}>{item.title}</h2>
        <IconButton name="x" label={t("action.close")} size="sm" onClick={onClose} />
      </div>

      <div className={css({ position: "relative", marginTop: "12px", borderRadius: "12px", overflow: "hidden", display: "grid", placeItems: "center", minHeight: "120px" })} style={{ background: ac.surfaceSunken }}>
        {canView ? (
          <>
            {/* The preview itself opens the full-screen viewer. */}
            <button
              type="button"
              onClick={() => setViewing(true)}
              aria-label={t("programs.viewInFullScreen", { title: item.title })}
              className={css({ display: "grid", placeItems: "center", width: "100%", padding: 0, border: 0, background: "transparent", cursor: "zoom-in", _focusVisible: { outline: "2px solid var(--colors-admin-focus)", outlineOffset: "-2px", borderRadius: "12px" } })}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- admin preview; next/image needs remotePatterns for the S3 host */}
              <img src={item.thumb || item.url} alt={item.alt} className={css({ display: "block", maxWidth: "100%", maxHeight: "240px", objectFit: "contain" })} />
            </button>
            <PictureButton name="maximize" label={t("programs.fullScreen")} onClick={() => setViewing(true)} className={css({ position: "absolute", top: "8px", right: "8px" })} />
          </>
        ) : item.type === "video" && item.url ? (
          <video src={item.url} controls preload="metadata" className={css({ display: "block", width: "100%", maxHeight: "240px" })} />
        ) : item.type === "audio" && item.url ? (
          <div className={css({ display: "grid", justifyItems: "center", gap: "12px", padding: "20px 12px", width: "100%" })}>
            <Icon name="music" size={32} strokeWidth={1.6} style={{ color: ac.muted }} />
            <audio src={item.url} controls preload="metadata" className={css({ width: "100%" })} />
          </div>
        ) : (
          <Icon name="media" size={32} strokeWidth={1.6} style={{ color: ac.muted }} />
        )}
      </div>

      <div className={css({ display: "flex", gap: "8px", marginTop: "12px" })}>
        <a href={item.url} target="_blank" rel="noopener noreferrer" className={buttonClass("secondary", "sm", css({ flex: 1 }))}>
          <Icon name="external" size={14} strokeWidth={2} />
          {t("programs.openOriginal")}
        </a>
        <Button
          size="sm"
          icon={copied ? "check" : "copy"}
          className={css({ flex: 1 })}
          onClick={() => {
            void navigator.clipboard?.writeText(item.url);
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1500);
          }}
        >
          {copied ? t("programs.copied") : t("programs.copyAddress")}
        </Button>
      </div>

      <dl className={css({ display: "grid", gridTemplateColumns: "auto minmax(0,1fr)", columnGap: "16px", rowGap: "6px", margin: "16px 0 0", paddingTop: "16px", fontSize: "13px" })} style={{ borderTop: `1px solid ${ac.rowLine}` }}>
        {[
          [t("programs.size"), [item.dims, item.size].filter(Boolean).join(" · ") || "—"],
          [t("programs.type"), item.mime || "—"],
          [t("programs.uploadedBy"), item.authorName || "—"],
          [t("programs.uploadedOn"), item.date || "—"],
        ].map(([k, v]) => (
          <div key={k} className={css({ display: "contents" })}>
            <dt style={{ color: ac.muted }}>{k}</dt>
            <dd className={css({ margin: 0, textAlign: "right", overflowWrap: "anywhere" })}>{v}</dd>
          </div>
        ))}
      </dl>

      {item.type === "image" ? (
        <label className={css({ display: "block", marginTop: "16px", paddingTop: "16px" })} style={{ borderTop: `1px solid ${ac.rowLine}` }}>
          <div className={sectionLabel} style={{ color: ac.sub }}>
            {t("programs.altText")}
          </div>
          <Textarea value={alt} onChange={(e) => setAlt(e.target.value)} onBlur={() => void commitAlt()} rows={3} placeholder={t("programs.altPlaceholder")} />
          <div className={css({ fontSize: "12.5px", marginTop: "6px", lineHeight: 1.5 })} style={{ color: ac.muted }}>
            {t("programs.altHelp")}
          </div>
        </label>
      ) : null}

      <div className={css({ paddingTop: "16px", marginTop: "16px" })} style={{ borderTop: `1px solid ${ac.rowLine}` }}>
        {/* Two-step (2026-11-12). Media has no Trash: the armed words say so. */}
        <DeleteButton size="sm" label={t("programs.deleteFile")} armedLabel={t("programs.clickToDeleteForGood")} onConfirm={onDelete} />
      </div>

      {viewing ? <Lightbox src={item.url || item.thumb} alt={item.alt} caption={`${item.title}${item.dims ? ` · ${item.dims}` : ""}`} onClose={() => setViewing(false)} /> : null}
    </div>
  );
}

