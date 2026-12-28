import { type NextRequest } from "next/server";
import { isTodaySomewhere, parseDate } from "@/lib/liturgical";
import { liturgicalForDate } from "@/lib/calendar";
import { saintForDate, saintExtras } from "@/lib/saints";
import { generateSaintProfile, aiEnabled, saintSlug, type SaintProfile } from "@/lib/saintProfile";
import { savedProfile, saveProfile } from "@/lib/savedProfiles";
import { claim } from "@/lib/serverNotes";

export const dynamic = "force-dynamic";
// Claude web search can take 20–40s; give it room so the page gets the grounded
// profile rather than falling back to the curated bio.
export const maxDuration = 60;

// One generation per saint is plenty — cache the result in memory for the life
// of the server. Durable storage (and human corrections) live in Supabase.
const cache = new Map<string, SaintProfile>();

export async function GET(request: NextRequest) {
  const date = parseDate(request.nextUrl.searchParams.get("date"));
  const lit = await liturgicalForDate(date);
  // No saint to profile on a feria — let the page keep its feria note.
  if (lit.rank === "feria") return Response.json({ profile: null, reason: "feria" });

  const saint = saintForDate(date);
  const extras = saintExtras(date);
  const curated = saint.name !== "Feria"; // one of the saints listed in saints.ts
  const name = lit.name || saint.name;
  const slug = saintSlug(name);

  // 1) In-memory cache.
  const cached = cache.get(slug);
  if (cached) return Response.json({ profile: cached });

  // 2) Stored/curated row (includes any human corrections).
  const stored = await savedProfile(slug);
  if (stored) {
    cache.set(slug, stored);
    return Response.json({ profile: stored });
  }

  // 3) Nothing written for this saint: the page shows its own line.
  if (!curated) return Response.json({ profile: null, reason: "not-written" });

  // 4) Have one written. It costs money, so only for today's saint, and only one
  //    try a day however many people open the page. The result is stored for good.
  const title = extras.title ?? saint.title ?? null;
  const monthDay = date.toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
  if (aiEnabled() && isTodaySomewhere(date) && (await claim(`once/saint/${slug}/${new Date().toISOString().slice(0, 10)}.json`))) {
    const generated = await generateSaintProfile(name, title, monthDay);
    if (generated) {
      cache.set(slug, generated);
      await saveProfile(generated);
      return Response.json({ profile: generated });
    }
  }

  // 5) Otherwise the curated bio, so the page still enriches.
  const bio = extras.bio ?? saint.bio ?? "";
  const fallback: SaintProfile = {
    slug, name, feastDay: monthDay,
    canonization: "", history: bio,
    contributions: "", patronage: "", feastEngagement: "",
    summary: bio, sources: [], source: "calendar",
  };
  return Response.json({ profile: fallback });
}
