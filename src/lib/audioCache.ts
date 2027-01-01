// Durable, provider-agnostic audio cache backed by Supabase Storage.
//
// Without it (no SUPABASE_SERVICE_ROLE_KEY) the TTS route behaves exactly as
// before — it synthesises on demand and leans on the CDN cache. With it, each
// unique (voice, rate, text) is synthesised ONCE, stored permanently, and served
// from storage on every later request — so repeated prayers ("Hail Mary", the
// rosary, devotions) never re-spend provider credits, even across deploys.

import { createHash } from "crypto";
import { releaseAudio, reserveAudio } from "./audioBudget";
import { serviceDb as service } from "./serviceDb";
import { asSpoken } from "./spoken";
import { kokoroEnabled } from "./kokoro";
import { synthesizeVoice } from "./tts";
import { standInVoice, voiceProvider } from "./voices";

const BUCKET = "tts-cache";

/** True when the durable cache is configured (service-role key present). */
export function audioCacheEnabled(): boolean {
  return service() !== null;
}

interface CacheKeyInput { text: string; rate?: number; voice?: string }

/** Stable key for a synthesis request. MUST match between the live route and the
 *  warm job, or pre-generated audio won't be hit at playback time. Mirrors the
 *  request the client makes: voice + rate (omitted when 0/absent) + the trimmed words as said. */
export function audioCacheKey({ text, rate, voice }: CacheKeyInput): string {
  const norm = `${voice ?? ""}|${rate && rate > 0 ? rate : ""}|${asSpoken(text.trim())}`;
  return createHash("sha256").update(norm).digest("hex");
}

const objectPath = (key: string) => `${key}.mp3`;

/** Return stored audio for a key, or null if absent / cache unconfigured. */
export async function readCachedAudio(key: string): Promise<Buffer | null> {
  const svc = service();
  if (!svc) return null;
  try {
    const { data, error } = await svc.storage.from(BUCKET).download(objectPath(key));
    if (error || !data) return null;
    const buf = Buffer.from(await data.arrayBuffer());
    return buf.length ? buf : null;
  } catch {
    return null;
  }
}

/** Persist audio for a key (best-effort; upsert so re-runs are harmless). */
export async function writeCachedAudio(key: string, audio: Buffer): Promise<void> {
  const svc = service();
  if (!svc) return;
  try {
    await svc.storage.from(BUCKET).upload(objectPath(key), audio, {
      contentType: "audio/mpeg",
      upsert: true,
      cacheControl: "31536000",
    });
  } catch {
    /* best-effort cache write */
  }
}

/** Set of cached keys currently in the bucket, for idempotent pre-warming. */
export async function listCachedKeys(): Promise<Set<string>> {
  const svc = service();
  const out = new Set<string>();
  if (!svc) return out;
  try {
    const { data } = await svc.storage.from(BUCKET).list("", { limit: 1000 });
    for (const f of data ?? []) {
      if (f.name.endsWith(".mp3")) out.add(f.name.slice(0, -4));
    }
  } catch { /* ignore */ }
  return out;
}

// Clips being made right now. The player asks for a clip twice at once (to play it
// and to draw its wave); both should wait for the same one.
const making = new Map<string, Promise<Buffer | "over-budget" | null>>();

/**
 * Cache-aware synthesis: serve stored audio if present, else synthesise once and
 * store it. "over-budget" means today's ceiling on new audio has been reached.
 */
export async function synthesizeCached(text: string, opts: { rate?: number; voice?: string }): Promise<Buffer | "over-budget" | null> {
  const key = audioCacheKey({ text, rate: opts.rate, voice: opts.voice });
  const hit = await readCachedAudio(key);
  if (hit) return hit;
  // Our own voices are read by our own server. When it isn't set up, or can't make
  // this clip in time, an everyday Google voice stands in, kept under its own name,
  // so our voice's clip can still be made later.
  const ours = !!opts.voice && voiceProvider(opts.voice) === "kokoro";
  const standIn = () => synthesizeCached(text, { rate: opts.rate, voice: standInVoice(opts.voice!) });
  if (ours && !kokoroEnabled()) return standIn();
  let job = making.get(key);
  if (!job) {
    job = (async () => {
      const line = await reserveAudio(text.length, opts.voice).catch(() => undefined);
      if (line === undefined) return null; // not made this time; the player asks again
      if (!line) return "over-budget" as const;
      const audio = await synthesizeVoice(text, opts);
      // The player asks again for a clip that failed; each try mustn't use up the day.
      if (audio) await writeCachedAudio(key, audio);
      else await releaseAudio(line);
      return audio ?? (ours ? standIn() : null);
    })().finally(() => making.delete(key));
    making.set(key, job);
  }
  return job;
}
