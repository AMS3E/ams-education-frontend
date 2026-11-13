// Shared plumbing for the /api/admin/* BFF read routes (the TanStack Query
// fetch targets). Each route: getSession() → 401 JSON when absent, then a
// FRESH readX() through the fast path (A6 removed the shared cache tier).
// The routes' remaining job is keeping the httpOnly token out of browser JS.
// Route Handlers only (imports next/server).

import { NextResponse } from "next/server";
import { AdminAuthError, AdminApiError } from "./client";
import { getT } from "@/lib/i18n/server";

/** 401 body. The client fetcher treats this status as "session gone" and
 *  sends the browser to /login. */
export async function bffAuthRequired(): Promise<NextResponse> {
  const t = await getT();
  return NextResponse.json({ error: t("core.bff.expired") }, { status: 401 });
}

/** Map a thrown read error to a JSON response. AdminAuthError means WordPress
 *  rejected the token mid-session → same 401 contract as a missing session. */
export async function bffError(e: unknown, resource: string): Promise<NextResponse> {
  if (e instanceof AdminAuthError) return bffAuthRequired();
  console.warn(`[api/admin/${resource}] ${e instanceof Error ? e.message : String(e)}`);
  const t = await getT();
  return NextResponse.json(
    { error: t("core.bff.loadFailed", { resource }) },
    { status: e instanceof AdminApiError ? 502 : 500 },
  );
}
