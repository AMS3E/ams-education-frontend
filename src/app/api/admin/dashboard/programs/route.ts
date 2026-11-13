import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { readProgramStats } from "@/lib/admin/dashboard-programs";
import { clampRange, DASH_DATE_RE, type DashRangeSpec } from "@/lib/admin/constants";
import { bffAuthRequired, bffError } from "@/lib/admin/bff";

// BFF read for the dashboard's Programs section (fast-api 1.9.0). Same window
// rules as /api/admin/dashboard: `range` 7/30/90, or a custom `from`/`to` that
// the plugin re-validates (90 days at most before fast-api 1.12.0).
export async function GET(req: Request) {
  const session = await getSession();
  if (!session) return bffAuthRequired();

  const params = new URL(req.url).searchParams;
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const spec: DashRangeSpec =
    DASH_DATE_RE.test(from) && DASH_DATE_RE.test(to) ? { from, to } : clampRange(params.get("range"));

  try {
    return NextResponse.json({ ...(await readProgramStats(spec, session.token)), fetchedAt: Date.now() });
  } catch (e) {
    return bffError(e, "dashboard-programs");
  }
}
