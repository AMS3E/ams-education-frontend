import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, SESSION_USER_COOKIE } from "@/lib/auth/constants";
import { checkSessionWithWordPress } from "@/lib/auth/session";

// /login sends a browser here when WordPress refuses its key (password
// changed, user deleted, security keys rotated, or on localhost another
// dashboard's cookie). Deletes the two session cookies, then back to /login,
// which now shows the form instead of looping to /admin (2026-11-14).
//
// The key is checked again here, so a link to this address can never sign out
// someone whose key WordPress accepts. Anything short of "valid" deletes, so a
// WordPress that flickers between refusing and not answering cannot bounce the
// browser between here and /login either.
export async function GET(req: NextRequest) {
  const state = await checkSessionWithWordPress();
  const res = NextResponse.redirect(new URL("/login", req.url));
  if (state !== "valid") {
    res.cookies.delete(SESSION_COOKIE);
    res.cookies.delete(SESSION_USER_COOKIE);
  }
  return res;
}
