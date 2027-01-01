// Provider-agnostic TTS entry point. Picks the backend (Google, ElevenLabs or Kokoro)
// for the requested voice and returns MP3 bytes. The route and the rest of the
// app only talk to this.

import { synthesize as googleSynthesize, googleTtsEnabled } from "./googleTts";
import { synthesizeEleven, elevenLabsEnabled } from "./elevenLabs";
import { synthesizeKokoro, kokoroEnabled } from "./kokoro";
import { asSpoken } from "./spoken";
import { voiceProvider } from "./voices";

/** True when any cloud voice backend is configured. */
export function cloudTtsEnabled(): boolean {
  return googleTtsEnabled() || elevenLabsEnabled() || kokoroEnabled();
}

interface SynthOptions {
  rate?: number;
  voice?: string;
}

/** Synthesise text with the backend that owns the requested voice. Falls back to
 *  whichever provider is configured if the chosen one is unavailable. */
export async function synthesizeVoice(shown: string, { rate, voice }: SynthOptions = {}): Promise<Buffer | null> {
  const text = asSpoken(shown);
  const provider = voice ? voiceProvider(voice) : googleTtsEnabled() ? "google" : "elevenlabs";

  // A Kokoro voice is never read by another backend here: the clip would be kept
  // under Michael's name. audioCache.ts asks for the stand-in voice instead.
  if (provider === "kokoro") return voice ? synthesizeKokoro(text, { rate, voice }) : null;

  if (provider === "elevenlabs" && elevenLabsEnabled() && voice) {
    return synthesizeEleven(text, { rate, voiceId: voice });
  }
  if (googleTtsEnabled()) return googleSynthesize(text, { rate, voice });
  if (elevenLabsEnabled() && voice) return synthesizeEleven(text, { rate, voiceId: voice });
  return null;
}
