import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { readDayBreakdown } from "@/lib/admin/dashboard-day";
import { DASH_DATE_RE } from "@/lib/admin/constants";
import { bffAuthRequired, bffError } from "@/lib/admin/bff";

// BFF read for one chart day's breakdown (fast-api 1.10.0). The plugin
// re-validates the date (real, not future; at most 400 days back before
// fast-api 1.12.0, which takes any day a long chart window can show); this route
// only shape-checks it.
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return bffAuthRequired();

  const params = new URL(req.url).searchParams;
  const d = params.get("d") ?? "";
  const kind = params.get("kind") === "programs" ? "programs" : "articles";
  if (!DASH_DATE_RE.test(d)) {
    return NextResponse.json({ error: "d must be YYYY-MM-DD" }, { status: 400 });
  }

  try {
    return NextResponse.json({ ...(await readDayBreakdown(d, kind, session.token)), fetchedAt: Date.now() });
  } catch (e) {
    return bffError(e, "dashboard-day");
  }
}
