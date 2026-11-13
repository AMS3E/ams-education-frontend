import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { readPosts, type ListPostsParams } from "@/lib/admin/posts";
import { DEFAULT_STATUSES, parseDateRange } from "@/lib/admin/constants";
import { bffAuthRequired, bffError } from "@/lib/admin/bff";

// BFF read for the admin Articles list, served FRESH on every request — the
// fast path answers in ~300ms, so the old shared 30min `unstable_cache` tier
// (and its visibility-scoped keys) is gone (A6). The route's remaining jobs:
// keep the httpOnly token out of browser JS, and normalize the filter params.
// The browser's TanStack Query cache still dedupes and serves back/forward.

// 20 rows a page (owner's call). ArticlesScreen mirrors this for its
// skeleton row count and its "1-20 of N" footer — change both together.
const PER_PAGE = 20;

/** "Now" with its LOCAL fields reading as site time (Asia/Phnom_Penh) — the
 *  same trick as dashboard.ts's `siteMidnight`. `post_date` is site-local, so a
 *  window's edges must be too; the old server-clock version put "last 7 days"
 *  seven hours adrift on Vercel (UTC) either side of midnight. */
function siteNow(): Date {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Phnom_Penh" }));
}

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** A Y-m-d moved by whole days — no zone math, the input carries none. */
function shiftDay(s: string, days: number): string {
  const [y, m, d] = s.split("-").map(Number);
  return ymd(new Date(y, m - 1, d + days));
}

/**
 * The `date` filter → the bounds both read paths take. Both are EXCLUSIVE
 * (`post_date > after`, `post_date < before`: WP_Date_Query's default, which
 * fast.php mirrors), so a custom window `from..to` becomes the last second
 * before `from` and the first second of the day after `to` — every post
 * stamped anywhere on either edge day is inside, midnight included. Presets
 * keep their old meaning ("7d" = after midnight seven days ago) and are
 * truncated to site-local midnight so every request within a day produces
 * the same strings — an intra-day-stable cache key.
 */
function dateBounds(raw: string): Pick<ListPostsParams, "after" | "before"> {
  if (!raw) return {};
  const range = parseDateRange(raw);
  if (range) {
    return {
      after: `${shiftDay(range.from, -1)}T23:59:59`,
      before: `${shiftDay(range.to, 1)}T00:00:00`,
    };
  }
  const now = siteNow();
  if (raw === "year") return { after: `${now.getFullYear()}-01-01T00:00:00` };
  const days = raw === "7d" ? 7 : raw === "30d" ? 30 : 0;
  if (!days) return {};
  return { after: `${ymd(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days))}T00:00:00` };
}

export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return bffAuthRequired();
  const { token } = session;

  const sp = new URL(req.url).searchParams;
  const params: ListPostsParams = {
    page: Math.max(1, Number(sp.get("page")) || 1),
    perPage: PER_PAGE,
    search: sp.get("q")?.trim() || undefined,
    status: sp.get("status") || DEFAULT_STATUSES,
    categoryId: Number(sp.get("category")) || undefined,
    authorId: Number(sp.get("author")) || undefined,
    ...dateBounds(sp.get("date") ?? ""),
  };

  try {
    return NextResponse.json({ ...(await readPosts(params, token)), fetchedAt: Date.now() });
  } catch (e) {
    return bffError(e, "posts");
  }
}
