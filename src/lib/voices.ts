// The voices offered in the in-app picker. Kept small and curated rather than
// exposing all ~40 Google voices. Shared by the picker UI and the TTS route
// (which validates the requested voice against this allowlist).

export type VoiceTier = "Neural2" | "Chirp3-HD" | "Studio";

export type VoiceProvider = "google" | "elevenlabs" | "kokoro";

export interface Voice {
  id: string; // provider voice id: Google name "en-US-Neural2-D", an ElevenLabs voice_id, or "kokoro-<voice>"
  short: string; // display identifier, e.g. "D" or "Charon"
  /** Distinct display name shown in the pickers. */
  name: string;
  gender: "Male" | "Female";
  tier: VoiceTier;
  /** Short character descriptor shown in the picker. */
  desc: string;
  /** Covered by the generous free tier for typical use (Neural2). */
  free: boolean;
  /** TTS backend. Omitted = Google (the original provider). */
  provider?: VoiceProvider;
}

// Michael, read by the open Kokoro model on our own voice server (see kokoro.ts).
export const DEFAULT_VOICE = "kokoro-am_michael";

/** The Google voice that reads when no other is named, or when Michael's server can't be reached. */
export const GOOGLE_DEFAULT_VOICE = "en-US-Neural2-D";

export const VOICES: Voice[] = [
  // Our own voice: no charge per character, so it counts as free.
  { id: "kokoro-am_michael", short: "Michael", name: "Michael", gender: "Male", tier: "Neural2", desc: "Warm & natural", free: true, provider: "kokoro" },
  // Neural2 — natural and free (1M characters/month).
  { id: "en-US-Neural2-D", short: "D", name: "Gabriel", gender: "Male", tier: "Neural2", desc: "Calm & clear", free: true },
  { id: "en-US-Neural2-J", short: "J", name: "Raphael", gender: "Male", tier: "Neural2", desc: "Deep & steady", free: true },
  { id: "en-US-Neural2-A", short: "A", name: "Ambrose", gender: "Male", tier: "Neural2", desc: "Bright & even", free: true },
  { id: "en-US-Neural2-C", short: "C", name: "Thérèse", gender: "Female", tier: "Neural2", desc: "Warm & gentle", free: true },
  { id: "en-US-Neural2-F", short: "F", name: "Cecilia", gender: "Female", tier: "Neural2", desc: "Soft & clear", free: true },
  { id: "en-US-Neural2-H", short: "H", name: "Bernadette", gender: "Female", tier: "Neural2", desc: "Light & graceful", free: true },
  // Chirp 3: HD — the most lifelike, premium pricing.
  { id: "en-US-Chirp3-HD-Charon", short: "Charon", name: "Augustine", gender: "Male", tier: "Chirp3-HD", desc: "Rich & lifelike", free: false },
  { id: "en-US-Chirp3-HD-Orus", short: "Orus", name: "Benedict", gender: "Male", tier: "Chirp3-HD", desc: "Bold & lifelike", free: false },
  { id: "en-US-Chirp3-HD-Kore", short: "Kore", name: "Catherine", gender: "Female", tier: "Chirp3-HD", desc: "Expressive & lifelike", free: false },
  { id: "en-US-Chirp3-HD-Aoede", short: "Aoede", name: "Clare", gender: "Female", tier: "Chirp3-HD", desc: "Lyrical & lifelike", free: false },
  // Studio — narration-tuned; smaller free tier.
  { id: "en-US-Studio-Q", short: "Q", name: "Jerome", gender: "Male", tier: "Studio", desc: "Studio narration", free: false },
  { id: "en-US-Studio-O", short: "O", name: "Monica", gender: "Female", tier: "Studio", desc: "Studio narration", free: false },
];

export const VOICE_TIERS: VoiceTier[] = ["Neural2", "Chirp3-HD", "Studio"];

// Said in plain words: the tier ids are the voice provider's product names.
export const TIER_NAME: Record<VoiceTier, string> = {
  "Neural2": "Everyday voices",
  "Chirp3-HD": "Most lifelike voices",
  "Studio": "Storyteller voices",
};

export const TIER_NOTE: Record<VoiceTier, string> = {
  "Neural2": "Clear and natural",
  "Chirp3-HD": "Closest to a person reading",
  "Studio": "Made for long listening",
};

export function isValidVoice(id: string): boolean {
  return VOICES.some((v) => v.id === id);
}

/** Which TTS backend serves a given voice id (defaults to Google). */
export function voiceProvider(id: string): VoiceProvider {
  return VOICES.find((v) => v.id === id)?.provider ?? "google";
}

/** The display name for a voice id (falls back to a generic label). */
export function voiceName(id: string): string {
  return VOICES.find((v) => v.id === id)?.name ?? "Voice";
}
