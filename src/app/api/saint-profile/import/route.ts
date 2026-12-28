import { type NextRequest } from "next/server";
import { refuseUnlessAdmin } from "@/lib/adminToken";
import { filterCatholicSources, type SaintSource } from "@/lib/saintProfile";
import { saveProfile } from "@/lib/savedProfiles";
import records from "@/data/saint-imports.json";

export const dynamic = "force-dynamic";

// Imports human-authored saint profiles committed at src/data/saint-imports.json
// (e.g. researched in batches by Claude) into the saint_profiles table. Each
// record carries the app's canonical slug so it lights up on the right day.
// Idempotent — re-running upserts; the RPC never overwrites a verified row.
//
//   GET /api/saint-profile/import   (needs BACKFILL_TOKEN; see adminToken.ts)

interface ImportRecord {
  slug: string;
  name: string;
  feast_day?: string;
  canonization?: string;
  history?: string;
  contributions?: string;
  patronage?: string;
  feast_engagement?: string;
  summary?: string;
  sources?: SaintSource[];
}

export async function GET(request: NextRequest) {
  const refused = refuseUnlessAdmin(request);
  if (refused) return refused;

  const recs = records as ImportRecord[];
  const ok: string[] = [];
  const failed: string[] = [];

  for (const r of recs) {
    if (!r.slug || !r.history) { failed.push(r.slug || "(no slug)"); continue; }
    const saved = await saveProfile({
      slug: r.slug,
      name: r.name,
      feastDay: r.feast_day ?? "",
      canonization: r.canonization ?? "",
      history: r.history,
      contributions: r.contributions ?? "",
      patronage: r.patronage ?? "",
      feastEngagement: r.feast_engagement ?? "",
      summary: r.summary ?? "",
      sources: filterCatholicSources(r.sources ?? []),
    });
    (saved ? ok : failed).push(r.slug);
  }

  return Response.json({ total: recs.length, imported: ok.length, failed });
}
