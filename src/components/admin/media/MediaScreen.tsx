"use client";

// Data orchestration for the Media grid (TanStack Query over the
// /api/admin/media BFF). URL stays the source of truth for search/type/page;
// upload, alt-save and delete invalidate the client cache, and the next
// fetch reads fresh data (the BFF is uncached since A6).

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import MediaView from "./MediaView";
import { useMediaList, useScreenRefresh, adminKeys, type MediaListFilters } from "@/lib/admin/queries";

/** About this many files a page; the real size is rounded UP to whole rows
 *  of the grid (owner, 2026-11-11: "it should be an image" in the gap the
 *  48th-of-49 left), e.g. 49 at 7 columns, 48 at 6 or 8, 50 at 5. */
const TARGET_PER_PAGE = 48;

export default function MediaScreen() {
  const sp = useSearchParams();
  const page = Math.max(1, Number(sp.get("page")) || 1);
  const q = (sp.get("q") ?? "").trim();
  const type = sp.get("type") ?? "";
  // The grid's column count, reported by MediaView once it has measured; the
  // first fetch waits for it (a frame), so the page is never fetched twice.
  const [cols, setCols] = useState(0);
  const perPage = cols > 0 ? cols * Math.ceil(TARGET_PER_PAGE / cols) : 0;
  const filters = useMemo<MediaListFilters>(() => ({ page, q, type, perPage }), [page, q, type, perPage]);

  const media = useMediaList(filters);
  const queryClient = useQueryClient();
  const { refreshing, refresh } = useScreenRefresh("media", [adminKeys.mediaRoot]);

  return (
    <MediaView
      result={media.data ?? { items: [], total: 0, totalPages: 1, page }}
      loading={media.isPending}
      fetching={media.isFetching}
      error={media.isError}
      fetchedAt={media.data?.fetchedAt}
      refreshing={refreshing}
      onRefresh={refresh}
      onMutated={() => queryClient.invalidateQueries({ queryKey: adminKeys.mediaRoot })}
      query={{ search: q, type, page }}
      perPage={perPage || TARGET_PER_PAGE}
      onColumns={setCols}
    />
  );
}
