import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { getPostPermalink } from "@/lib/admin/posts";
import { bffAuthRequired, bffError } from "@/lib/admin/bff";

// BFF read for ONE post's real WordPress permalink — what the Articles list's
// View / Copy URL row actions resolve once a row is rested on (resolvePostLink
// in ArticlesView). The list itself never carries a permalink: its rows come
// from fast.php, which cannot compute one, so this is one core REST round trip
// for the one row the user is about to act on. Same shape as every other
// /api/admin read: session gate, then a fresh read with the httpOnly token.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return bffAuthRequired();

  const { id } = await params;
  const postId = Number(id);
  if (!Number.isInteger(postId) || postId <= 0) {
    return NextResponse.json({ error: "Invalid post id." }, { status: 400 });
  }

  try {
    const result = await getPostPermalink(postId, session.token);
    return NextResponse.json({ link: result?.link ?? "", status: result?.status ?? "" });
  } catch (e) {
    return bffError(e, "post-link");
  }
}
