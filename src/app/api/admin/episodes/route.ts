import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth/session";
import { readEpisodeIndex } from "@/lib/admin/episodes-index";
import { bffAuthRequired, bffError } from "@/lib/admin/bff";

// BFF read for All Episodes (Programs › All episodes), fresh on every request.
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) return bffAuthRequired();
  const sp = req.nextUrl.searchParams;
  try {
    const result = await readEpisodeIndex(
      {
        filter: sp.get("filter") === "none" ? "none" : "all",
        q: (sp.get("q") ?? "").slice(0, 100),
        page: Math.max(1, Number(sp.get("page")) || 1),
      },
      session.token,
    );
    return NextResponse.json({ ...result, fetchedAt: Date.now() });
  } catch (e) {
    return bffError(e, "episodes");
  }
}
