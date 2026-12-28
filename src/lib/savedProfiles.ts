// Saint profiles kept in the saint_profiles table (server-side only).

import { supabase } from "./supabase";
import { serviceDb } from "./serviceDb";
import { filterCatholicSources, type SaintProfile, type SaintSource } from "./saintProfile";

interface ProfileRow {
  slug: string;
  name: string;
  feast_day: string | null;
  canonization: string | null;
  history: string | null;
  contributions: string | null;
  patronage: string | null;
  feast_engagement: string | null;
  summary: string | null;
  sources: SaintSource[] | null;
  verified: boolean | null;
}

function rowToProfile(r: ProfileRow): SaintProfile {
  return {
    slug: r.slug,
    name: r.name,
    feastDay: r.feast_day ?? "",
    canonization: r.canonization ?? "",
    history: r.history ?? "",
    contributions: r.contributions ?? "",
    patronage: r.patronage ?? "",
    feastEngagement: r.feast_engagement ?? "",
    summary: r.summary ?? "",
    sources: filterCatholicSources(Array.isArray(r.sources) ? r.sources : []),
    source: "stored",
  };
}

/** Best-effort read of a stored (possibly human-corrected) profile. */
export async function savedProfile(slug: string): Promise<SaintProfile | null> {
  try {
    const { data, error } = await supabase
      .from("saint_profiles")
      .select("slug,name,feast_day,canonization,history,contributions,patronage,feast_engagement,summary,sources,verified")
      .eq("slug", slug)
      .maybeSingle();
    if (error) console.error(`[saints] couldn't read saved profiles: ${error.code} ${error.message}`);
    if (error || !data) return null;
    return rowToProfile(data as ProfileRow);
  } catch {
    return null;
  }
}

/**
 * Best-effort save, for later review and correction. The database function never
 * overwrites a row a person has marked verified. It is called with the server's own
 * key: after migration 0003 the public key may not call it.
 */
export async function saveProfile(p: Omit<SaintProfile, "source" | "generatedAt">): Promise<boolean> {
  try {
    const { error } = await (serviceDb() ?? supabase).rpc("upsert_saint_profile", {
      p_slug: p.slug,
      p_name: p.name,
      p_feast_day: p.feastDay,
      p_canonization: p.canonization,
      p_history: p.history,
      p_contributions: p.contributions,
      p_patronage: p.patronage,
      p_feast_engagement: p.feastEngagement,
      p_summary: p.summary,
      p_sources: p.sources,
    });
    if (error) console.error(`[saints] couldn't save ${p.slug}: ${error.code} ${error.message}`);
    return !error;
  } catch {
    return false;
  }
}
