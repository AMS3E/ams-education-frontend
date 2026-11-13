"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { css } from "@/styled-system/css";
import { ac, textPx } from "../tokens";
import { SearchInput } from "../Dropdown";
import { Surface, PageHeader, Segmented, StatusPill, Badge, Table, Th, Td, Tr, TableFooter, Button, IconButton, EmptyState, Checkbox, DeleteButton, Toast, Field, Select, textButtonClass } from "../ui";
import { Bar, SkeletonKeyframes } from "../Skeleton";
import Dialog from "../Dialog";
import RefreshButton from "../RefreshButton";
import ProgramsTabs from "./ProgramsTabs";
import { useI18n } from "../i18n";
import { siteDay, splitName } from "../articles/article-i18n";
import { useEpisodeIndex, useScreenRefresh, adminKeys } from "@/lib/admin/queries";
import { moveEpisodesAction, trashEpisodesAction, showSeasonsAction, matchingEpisodeIdsAction, type BulkResult } from "@/lib/admin/episode-bulk-actions";
import { purgeLegacyCacheAction } from "@/lib/admin/cache-actions";
import type { EpisodeFilter, IndexedEpisode, MoveTarget } from "@/lib/admin/episodes-index";

/* -------------------------------------------------------------------------- *
 * Programs › All episodes (owner, 2026-11-13).
 *
 * Every episode on the site in one table, with a "No program" filter, so a
 * PERSON decides what happens to episodes nothing lists any more: left behind
 * by a deleted program (deleting a program leaves its episodes alone on
 * purpose, so an accidental delete never takes them) or never linked at all
 * (325 Daily Feed episodes from 2024). Tick rows, then Move to program… (a
 * program and one of its seasons; addresses never change) or Move to trash.
 *
 * Bulk writes run in batches: the plugin works ~15s per call and names what it
 * had no time for, and the screen calls again with those, showing progress.
 * -------------------------------------------------------------------------- */

const isKhmer = (s: string) => /[ក-៿]/.test(s);
const CHUNK = 40;

type Job = { kind: "move" | "trash"; done: number; total: number };

export default function AllEpisodesScreen() {
  const { t, intl, locale } = useI18n();
  const num = (n: number) => n.toLocaleString(intl);
  const queryClient = useQueryClient();

  const [filter, setFilter] = useState<EpisodeFilter>("all");
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  // A pause in typing runs the search (server-side: titles, labels, ids).
  useEffect(() => {
    const h = window.setTimeout(() => {
      setQ(typed.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(h);
  }, [typed]);

  const list = useEpisodeIndex({ filter, q, page });
  const { refreshing, refresh } = useScreenRefresh("episodes", [adminKeys.episodesRoot]);
  const data = list.data;
  const items = data?.items ?? [];

  // Ticked ids (kept across pages, so a person can gather a month at a time).
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [gone, setGone] = useState<Set<number>>(new Set());
  const [job, setJob] = useState<Job | null>(null);
  const [moving, setMoving] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [selectingAll, setSelectingAll] = useState(false);

  const shown = items.filter((e) => !gone.has(e.id));
  const pageIds = shown.map((e) => e.id);
  const pageAll = pageIds.length > 0 && pageIds.every((id) => picked.has(id));
  const pageSome = pageIds.some((id) => picked.has(id));
  const total = data?.total ?? 0;
  const busy = job !== null;

  const toggle = (id: number, on: boolean) =>
    setPicked((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  const togglePage = (on: boolean) =>
    setPicked((s) => {
      const n = new Set(s);
      for (const id of pageIds) {
        if (on) n.add(id);
        else n.delete(id);
      }
      return n;
    });

  const changeFilter = (f: EpisodeFilter) => {
    setFilter(f);
    setPage(1);
    setPicked(new Set());
  };

  const selectAllMatching = async () => {
    setSelectingAll(true);
    const ids = await matchingEpisodeIdsAction(filter, q);
    setSelectingAll(false);
    if (ids) setPicked(new Set(ids));
    else setNote(t("programs.all.bulkFailed"));
  };

  /** Run a bulk write over the ticked ids in batches, with progress. */
  const run = async (kind: Job["kind"], call: (ids: number[]) => Promise<BulkResult>): Promise<number[]> => {
    let queue = [...picked];
    const done: number[] = [];
    let failed = 0;
    setJob({ kind, done: 0, total: queue.length });
    setNote(null);
    while (queue.length) {
      const chunk = queue.slice(0, CHUNK);
      const res = await call(chunk);
      if (!res.ok) {
        setNote(res.error ?? t("programs.all.bulkFailed"));
        break;
      }
      done.push(...res.done);
      failed += res.failed.length;
      // Hide what's done at once (it leaves "No program", or the list).
      setGone((g) => new Set([...g, ...res.done]));
      setJob({ kind, done: done.length, total: done.length + failed + queue.length - chunk.length + res.left.length });
      queue = [...res.left, ...queue.slice(chunk.length)];
      if (!res.done.length && !res.failed.length && res.left.length) break; // no progress: stop, don't spin
    }
    setPicked((s) => new Set([...s].filter((id) => !done.includes(id))));
    setJob(null);
    await queryClient.invalidateQueries({ queryKey: adminKeys.episodesRoot });
    setGone(new Set());
    if (failed) setNote((n) => n ?? t("programs.all.someFailed", { n: num(failed) }));
    return done;
  };

  const doTrash = async () => {
    const done = await run("trash", trashEpisodesAction);
    if (done.length) say(t("programs.all.trashedN", { n: num(done.length) }));
  };

  const doMove = async (target: MoveTarget, season: { index: number; name: string } | null) => {
    setMoving(false);
    const done = await run("move", (ids) => moveEpisodesAction(ids, target.showId, season));
    if (done.length) {
      say(t("programs.all.movedN", { n: num(done.length), program: target.title }));
      // The program's pages on the WordPress site list episodes: clear them once.
      void purgeLegacyCacheAction(done[0]).catch(() => undefined);
    }
  };

  const [pill, setPill] = useState<string | null>(null);
  const say = (text: string) => {
    setPill(text);
    window.setTimeout(() => setPill(null), 3200);
  };

  const counts = data?.counts;
  const sub = list.isPending
    ? t("status.loading")
    : t("programs.all.sub", { count: num(counts?.all ?? 0), none: num(counts?.none ?? 0) });

  const start = total === 0 ? 0 : (page - 1) * (data?.perPage ?? 50) + 1;
  const end = Math.min(total, page * (data?.perPage ?? 50));

  let body: React.ReactNode;
  if (list.isError && !data) {
    body = <EmptyState icon="x" title={t("programs.all.loadFailed")} body={t("programs.wpNoAnswer")} />;
  } else if (!list.isPending && shown.length === 0) {
    body =
      filter === "none" && !q ? (
        <EmptyState icon="check" title={t("programs.all.emptyNone")} body={t("programs.all.emptyNoneBody")} />
      ) : (
        <EmptyState icon="programs" title={t("programs.all.emptyMatch")} body={t("programs.trySearch")} />
      );
  } else {
    body = (
      <Table>
        <thead>
          <tr>
            <Th width="44px">
              <Checkbox checked={pageAll} indeterminate={!pageAll && pageSome} disabled={busy || !pageIds.length} onChange={togglePage} label={t("programs.all.selectPage")} />
            </Th>
            <Th>{t("programs.all.colEpisode")}</Th>
            <Th>{t("programs.all.colProgram")}</Th>
            <Th width="180px">{t("common.author")}</Th>
            <Th width="130px">{t("programs.all.colStatus")}</Th>
            <Th width="140px">{t("programs.all.colDate")}</Th>
          </tr>
        </thead>
        <tbody style={{ opacity: list.isFetching && !list.isPending ? 0.6 : 1, transition: "opacity 120ms ease" }}>
          {list.isPending
            ? Array.from({ length: 8 }, (_, i) => (
                <tr key={i}>
                  <Td><Bar w={18} h={18} /></Td>
                  <Td><Bar w={260} h={14} /></Td>
                  <Td><Bar w={140} h={14} /></Td>
                  <Td><Bar w={110} h={14} /></Td>
                  <Td><Bar w={70} h={14} /></Td>
                  <Td><Bar w={90} h={14} /></Td>
                </tr>
              ))
            : shown.map((e) => <Row key={e.id} e={e} picked={picked.has(e.id)} disabled={busy} onPick={(on) => toggle(e.id, on)} locale={locale} />)}
        </tbody>
      </Table>
    );
  }

  const nPicked = picked.size;

  return (
    <div>
      <PageHeader
        inlineSub
        title={t("programs.all.title")}
        sub={sub}
        actions={
          <>
            <ProgramsTabs />
            <RefreshButton fetchedAt={data?.fetchedAt} refreshing={refreshing} onRefresh={refresh} />
          </>
        }
      />

      {/* Tools: search + the All / No program switch, then the selection bar. */}
      <div className={css({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "12px", marginBottom: "16px" })}>
        <div
          className={css({ display: "inline-flex", flexWrap: "wrap", alignItems: "center", gap: "8px", maxWidth: "100%", minWidth: 0, padding: "6px", borderRadius: "26px" })}
          style={{ background: ac.surface, boxShadow: ac.shadowSm }}
        >
          <form onSubmit={(ev) => ev.preventDefault()} role="search" className={css({ display: "flex", width: "320px", maxWidth: "100%" })}>
            <SearchInput placeholder={t("programs.all.search")} value={typed} onValueChange={setTyped} round />
          </form>
          <Segmented
            ariaLabel={t("programs.all.filter")}
            value={filter}
            onChange={changeFilter}
            options={[
              { value: "all", label: t("programs.all.filterAll", { n: num(counts?.all ?? 0) }) },
              { value: "none", label: t("programs.all.filterNone", { n: num(counts?.none ?? 0) }) },
            ]}
          />
        </div>
      </div>

      {nPicked > 0 || busy ? (
        <div
          role="region"
          aria-label={t("programs.all.selection")}
          className={css({ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px", padding: "10px 16px", borderRadius: "16px", marginBottom: "16px" })}
          style={{ background: ac.surface, boxShadow: ac.shadowSm }}
        >
          {job ? (
            <span className={css({ fontSize: "14px", fontWeight: 500, fontVariantNumeric: "tabular-nums" })}>
              {t(job.kind === "move" ? "programs.all.moving" : "programs.all.trashingN", { done: num(job.done), total: num(job.total) })}
            </span>
          ) : (
            <>
              <span className={css({ fontSize: "14px", fontWeight: 600, fontVariantNumeric: "tabular-nums" })}>{t("programs.all.selected", { n: num(nPicked) })}</span>
              {total > nPicked ? (
                <button type="button" className={textButtonClass("accent")} disabled={selectingAll} onClick={() => void selectAllMatching()}>
                  {t("programs.all.selectAllMatching", { n: num(total) })}
                </button>
              ) : null}
              <button type="button" className={textButtonClass("muted")} onClick={() => setPicked(new Set())}>
                {t("programs.all.clear")}
              </button>
              <span className={css({ flex: 1 })} />
              <Button icon="programs" onClick={() => setMoving(true)} disabled={!data?.targets.length}>
                {t("programs.all.move")}
              </Button>
              <DeleteButton
                label={t("programs.all.trash")}
                armedLabel={t("programs.all.trashArmed", { n: num(nPicked) })}
                onConfirm={() => void doTrash()}
              />
            </>
          )}
        </div>
      ) : null}

      <Surface>
        {body}
        <SkeletonKeyframes />
        <TableFooter>
          <span>{list.isPending ? <Bar w={140} h={13} /> : total === 0 ? "" : t("programs.all.showing", { start: num(start), end: num(end), total: num(total) })}</span>
          <span className={css({ display: "inline-flex", alignItems: "center", gap: "4px" })}>
            <IconButton name="chevronLeft" label={t("programs.all.prev")} size="sm" disabled={page <= 1 || busy} onClick={() => setPage((p) => p - 1)} />
            <span className={css({ padding: "0 6px" })} style={{ color: ac.sub }}>
              {t("programs.all.pageOf", { page: num(page), pages: num(data?.totalPages ?? 1) })}
            </span>
            <IconButton name="chevronRight" label={t("programs.all.next")} size="sm" disabled={page >= (data?.totalPages ?? 1) || busy} onClick={() => setPage((p) => p + 1)} />
          </span>
        </TableFooter>
      </Surface>

      {moving && data ? <MoveDialog count={nPicked} targets={data.targets} onClose={() => setMoving(false)} onMove={(tg, s) => void doMove(tg, s)} /> : null}
      {note ? <Toast onDismiss={() => setNote(null)}>{note}</Toast> : null}
      {pill ? (
        <div role="status" className={css({ position: "fixed", left: "50%", bottom: "24px", transform: "translateX(-50%)", padding: "10px 18px", borderRadius: "999px", fontSize: "14px", fontWeight: 500, zIndex: 50 })} style={{ background: ac.text, color: ac.surface, boxShadow: ac.shadowMd }}>
          {pill}
        </div>
      ) : null}
    </div>
  );
}

function Row({ e, picked, disabled, onPick, locale }: { e: IndexedEpisode; picked: boolean; disabled: boolean; onPick: (on: boolean) => void; locale: "en" | "km" }) {
  const { t } = useI18n();
  const status = e.status === "publish" ? "Published" : e.status === "pending" ? "Pending" : "Draft";
  const statusText = e.status === "publish" ? t("status.published") : e.status === "pending" ? t("status.pending") : t("status.draft");
  const author = splitName(e.author ?? "");
  return (
    <Tr selected={picked}>
      <Td style={{ verticalAlign: "top" }}>
        <span style={{ display: "inline-block", paddingTop: 10 }}>
          <Checkbox checked={picked} disabled={disabled} onChange={onPick} label={t("programs.all.selectRow", { title: e.title })} />
        </span>
      </Td>
      <Td>
        <div className={css({ display: "flex", gap: "12px", alignItems: "flex-start", minWidth: "280px" })}>
          {e.thumbnail ? (
            // eslint-disable-next-line @next/next/no-img-element -- admin thumbnail; next/image needs remotePatterns for the S3 host
            <img src={e.thumbnail} alt="" loading="lazy" style={{ width: 72, height: 40, objectFit: "cover", borderRadius: 8, flex: "none", background: ac.surface3 }} />
          ) : (
            <span style={{ width: 72, height: 40, borderRadius: 8, flex: "none", background: ac.fill }} />
          )}
          <div className={css({ minWidth: 0 })}>
            <div className={css({ fontWeight: 500, lineHeight: 1.5, lineClamp: 2 })} style={{ fontSize: textPx(isKhmer(e.title) ? 14.5 : 14) }}>
              {e.title}
            </div>
            <div className={css({ display: "flex", flexWrap: "wrap", gap: "4px 0", fontSize: "12.5px", marginTop: "2px" })} style={{ color: ac.muted }}>
              {e.label ? <span className={css({ marginRight: "10px", fontVariantNumeric: "tabular-nums" })}>{e.label}</span> : null}
              {e.permalink ? (
                <a href={e.permalink} target="_blank" rel="noopener noreferrer" className={textButtonClass("accent", "sm")} aria-label={t("programs.all.viewAria", { title: e.title })}>
                  {t("programs.all.view")}
                </a>
              ) : null}
              {e.programType === "movie" ? (
                <>
                  <span aria-hidden className={css({ padding: "0 6px" })} style={{ color: ac.border }}>|</span>
                  <Link href={`/admin/programs/${e.programId}?ep=${e.id}`} className={textButtonClass("accent", "sm")} aria-label={t("programs.all.openAria", { title: e.title })}>
                    {t("programs.all.open")}
                  </Link>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </Td>
      <Td>
        {e.programId ? (
          <>
            <div className={css({ fontSize: "13.5px", fontWeight: 500, lineHeight: 1.5, lineClamp: 1 })}>{e.programTitle}</div>
            {e.season ? <div className={css({ fontSize: "12.5px" })} style={{ color: ac.muted }}>{e.season}</div> : null}
          </>
        ) : (
          <Badge tone="warn">{t("programs.all.noProgram")}</Badge>
        )}
      </Td>
      <Td>
        {/* Same two-line name as the Articles list: English, Khmer under it. */}
        {author.en || author.km ? (
          <>
            <div title={e.author} className={css({ fontSize: "13.5px", fontWeight: 500, lineHeight: 1.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })}>
              {author.en || author.km}
            </div>
            {author.en && author.km ? (
              <div className={css({ fontSize: "12.5px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" })} style={{ color: ac.muted }}>
                {author.km}
              </div>
            ) : null}
          </>
        ) : (
          <span style={{ color: ac.muted }}>—</span>
        )}
      </Td>
      <Td>
        <StatusPill status={status} label={statusText} />
      </Td>
      <Td>
        <span className={css({ fontSize: "13px", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" })}>{siteDay(locale, e.date)}</span>
      </Td>
    </Tr>
  );
}

/** Pick a program (one with an episode container), then one of its seasons. */
function MoveDialog({
  count,
  targets,
  onClose,
  onMove,
}: {
  count: number;
  targets: MoveTarget[];
  onClose: () => void;
  onMove: (target: MoveTarget, season: { index: number; name: string } | null) => void;
}) {
  const { t, intl } = useI18n();
  const [showId, setShowId] = useState(0);
  const [seasons, setSeasons] = useState<{ index: number; name: string }[] | null | "loading">(null);
  const [season, setSeason] = useState("");
  const target = targets.find((x) => x.showId === showId);

  // The seasons are read when a program is picked (the newest one preselected,
  // like the episode dialog); a later pick wins over a slower earlier read.
  const latest = useRef(0);
  const pickProgram = (id: number) => {
    setShowId(id);
    setSeason("");
    setSeasons("loading");
    latest.current = id;
    void showSeasonsAction(id).then((s) => {
      if (latest.current !== id) return;
      setSeasons(s ?? []);
      if (s && s.length) setSeason(String(s[s.length - 1].index));
    });
  };

  const list = Array.isArray(seasons) ? seasons : [];
  const picked = list.find((s) => String(s.index) === season) ?? null;
  const ready = !!target && seasons !== "loading" && (list.length === 0 || !!picked);

  return (
    <Dialog
      title={t("programs.all.moveTitle", { n: count.toLocaleString(intl) })}
      sub={t("programs.all.moveSub")}
      width={520}
      onClose={onClose}
      footer={
        <>
          <span className={css({ flex: 1 })} />
          <Button variant="ghost" onClick={onClose}>
            {t("action.cancel")}
          </Button>
          <Button variant="primary" disabled={!ready} onClick={() => target && onMove(target, picked)}>
            {t("programs.all.moveConfirm", { n: count.toLocaleString(intl) })}
          </Button>
        </>
      }
    >
      <div className={css({ display: "grid", gap: "16px" })}>
        <Field label={t("programs.all.pickProgram")}>
          <Select value={String(showId)} onChange={(ev) => pickProgram(Number(ev.currentTarget.value))}>
            <option value="0" disabled>
              {t("programs.all.pickProgramPlaceholder")}
            </option>
            {targets.map((x) => (
              <option key={x.showId} value={x.showId}>
                {x.title}
                {x.status !== "publish" ? ` (${t("status.draft")})` : ""}
              </option>
            ))}
          </Select>
        </Field>
        {target ? (
          <Field label={t("programs.all.pickSeason")}>
            {seasons === "loading" ? (
              <div className={css({ fontSize: "13.5px", padding: "8px 0" })} style={{ color: ac.muted }}>
                {t("programs.all.seasonsLoading")}
              </div>
            ) : list.length ? (
              <Select value={season} onChange={(ev) => setSeason(ev.currentTarget.value)}>
                {list.map((s) => (
                  <option key={s.index} value={s.index}>
                    {s.name || `#${s.index + 1}`}
                  </option>
                ))}
              </Select>
            ) : (
              <div className={css({ fontSize: "13.5px", padding: "8px 0" })} style={{ color: ac.muted }}>
                {t("programs.all.seasonByLabel")}
              </div>
            )}
          </Field>
        ) : null}
      </div>
    </Dialog>
  );
}
