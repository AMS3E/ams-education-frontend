import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { readPrograms } from "@/lib/admin/programs";
import { programByPostId, wpProgramLinks } from "@/lib/programs";
import { bffAuthRequired, bffError } from "@/lib/admin/bff";

// BFF read for the Programs list (~20 movies), fresh on every request (A6).
export async function GET() {
  const session = await getSession();
  if (!session) return bffAuthRequired();
  const { token } = session;

  try {
    const [items, siteLinks] = await Promise.all([
      readPrograms(token),
      // The WordPress addresses for the cards' View buttons (cached an hour).
      // Unreachable = no View links, never a broken list.
      wpProgramLinks().catch(() => new Map<number, string>()),
    ]);
    // Each published program's address on THIS site, from the routing
    // registry (the Menus screen's program picker needs it), plus its
    // WordPress page for the card's View button.
    const withPaths = await Promise.all(
      items.map(async (p) => {
        if (p.status !== "publish") return p;
        const ref = await programByPostId(p.id).catch(() => undefined);
        const siteUrl = siteLinks.get(p.id);
        return { ...p, ...(ref?.slug ? { publicPath: `/program/${ref.slug}` } : {}), ...(siteUrl ? { siteUrl } : {}) };
      }),
    );
    return NextResponse.json({ items: withPaths, fetchedAt: Date.now() });
  } catch (e) {
    return bffError(e, "programs");
  }
}
