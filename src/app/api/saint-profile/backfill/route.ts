import { type NextRequest } from "next/server";
import { refuseUnlessAdmin } from "@/lib/adminToken";
import { liturgicalForDate } from "@/lib/calendar";
import { allCuratedSaints, saintExtras } from "@/lib/saints";
import { supabase } from "@/lib/supabase";
import { generateSaintProfile, aiEnabled, saintSlug } from "@/lib/saintProfile";
import { saveProfile } from "@/lib/savedProfiles";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Pre-generate ("pull") saint-of-the-day profiles with Claude and store them, so
// every page is ready before anyone visits. Generates a small batch per call
// (web search is slow); call repeatedly until `remaining` is 0.
//
//   GET /api/saint-profile/backfill?limit=4
//
// Guard: needs BACKFILL_TOKEN (see adminToken.ts). Without it set, nobody can run this.

export async function GET(request: NextRequest) {
  const refused = refuseUnlessAdmin(request);
  if (refused) return refused;
  if (!aiEnabled()) {
    return Response.json({ error: "ANTHROPIC_API_KEY not configured" }, { status: 400 });
  }

  const limit = Math.min(8, Math.max(1, Number(request.nextUrl.searchParams.get("limit")) || 4));

  // Which slugs are already stored?
  let existing = new Set<string>();
  try {
    const { data } = await supabase.from("saint_profiles").select("slug");
    if (data) existing = new Set((data as { slug: string }[]).map((r) => r.slug));
  } catch { /* table missing — treat as empty */ }

  // Resolve each curated saint to its canonical name on its 2026 date (so the
  // slug matches what the page requests), skipping ferias and already-stored.
  const year = new Date().getFullYear();
  const todo: { name: string; title: string | null; monthDay: string }[] = [];
  for (const s of allCuratedSaints()) {
    const date = new Date(Date.UTC(year, s.month - 1, s.day));
    const lit = await liturgicalForDate(date);
    if (lit.rank === "feria") continue;
    const name = lit.name || s.name;
    if (existing.has(saintSlug(name))) continue;
    const extras = saintExtras(date);
    const monthDay = date.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
    todo.push({ name, title: extras.title ?? null, monthDay });
  }

  const batch = todo.slice(0, limit);
  const results = await Promise.all(
    batch.map(async (t) => {
      const profile = await generateSaintProfile(t.name, t.title, t.monthDay);
      if (!profile) return { name: t.name, ok: false as const };
      const ok = await saveProfile(profile);
      return { name: profile.name, ok, sources: profile.sources.length };
    }),
  );

  return Response.json({
    generated: results.filter((r) => r.ok).length,
    failed: results.filter((r) => !r.ok).map((r) => r.name),
    remaining: Math.max(0, todo.length - batch.length),
    results,
  });
}
