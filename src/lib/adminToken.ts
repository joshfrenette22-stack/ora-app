// Guards the upkeep routes, which spend money or write to the database. They stay
// shut until BACKFILL_TOKEN is set, and then need it as ?token= or, better, as an
// "Authorization: Bearer" header, which stays out of logs.

import { createHash, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** A response that turns the caller away, or null when they may go on. */
export function refuseUnlessAdmin(request: NextRequest): Response | null {
  const token = process.env.BACKFILL_TOKEN?.trim();
  const given =
    request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? request.nextUrl.searchParams.get("token") ?? "";
  if (token && timingSafeEqual(digest(given), digest(token))) return null;
  return Response.json({ error: "unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
}
