// Kokoro, an open speech model, on a voice server of our own (server-side only).
//
// SETUP: run a server that speaks the OpenAI speech API (POST /v1/audio/speech),
// such as scripts/kokoro-server.py or Kokoro-FastAPI, and set KOKORO_TTS_URL to
// its address (https://voice.example.com). KOKORO_TTS_KEY, if set, is sent as a
// bearer token. Voices are declared in voices.ts with provider "kokoro" and the
// id "kokoro-<voice>", e.g. "kokoro-am_michael".
//
// Without KOKORO_TTS_URL, or when the server is slow or down, audioCache.ts has
// the stand-in Google voice read the clip instead.

/** One clip, a little less than the route allows itself, leaving time for the stand-in voice. */
const TRY_MS = Number(process.env.KOKORO_TIMEOUT_MS) || 40_000;
/** The pace at the app's "normal" speed: a little slower than the model's own, for prayer. */
const PACE = 0.9;

export function kokoroEnabled(): boolean {
  return Boolean(process.env.KOKORO_TTS_URL);
}

interface KokoroOptions {
  /** Speed multiplier from the app (1 = normal). */
  rate?: number;
  /** The app's voice id, "kokoro-<voice>". */
  voice: string;
}

/** Synthesise text to MP3 bytes on the Kokoro server, or null if unavailable/failed. */
export async function synthesizeKokoro(text: string, { rate, voice }: KokoroOptions): Promise<Buffer | null> {
  const base = process.env.KOKORO_TTS_URL?.replace(/\/+$/, "");
  if (!base || !text.trim()) return null;
  const key = process.env.KOKORO_TTS_KEY;
  try {
    const res = await fetch(`${base}/v1/audio/speech`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}) },
      signal: AbortSignal.timeout(TRY_MS),
      body: JSON.stringify({
        model: "kokoro",
        input: text,
        voice: voice.replace(/^kokoro-/, ""),
        response_format: "mp3",
        speed: Math.min(2, Math.max(0.5, (rate && rate > 0 ? rate : 1) * PACE)),
      }),
    });
    if (!res.ok) {
      console.error(`[kokoro] HTTP ${res.status} voice=${voice}`);
      return null;
    }
    const buf = Buffer.from(await res.arrayBuffer());
    return buf.length ? buf : null;
  } catch (err) {
    console.error(`[kokoro] no answer voice=${voice}:`, err instanceof Error ? err.message : err);
    return null;
  }
}
