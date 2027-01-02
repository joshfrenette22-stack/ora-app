// The voices offered in the in-app picker. Kept small and curated rather than
// exposing all ~40 Google voices. Shared by the picker UI and the TTS route
// (which validates the requested voice against this allowlist).

export type VoiceTier = "Own" | "Neural2" | "Chirp3-HD" | "Studio";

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

/** The Google voice that reads when no other is named, or when our own voice server can't be reached. */
export const GOOGLE_DEFAULT_VOICE = "en-US-Neural2-D";

// Jerome reads by default: a Studio voice, which costs ten times what Gabriel does for
// each new clip (see audioBudget.ts). Our own voices (Kokoro, see kokoro.ts) are set
// aside for now: the voice server is too slow to make a long passage the first time
// it is asked for. To bring them back, name "kokoro-am_michael" here and add "Own"
// to VOICE_TIERS below.
export const DEFAULT_VOICE = "en-US-Studio-Q";

export const VOICES: Voice[] = [
  // Our own voices: no charge per character, so they count as free. Chosen by ear
  // for a plain, steady reading; the model's livelier voices are left out on purpose.
  { id: "kokoro-am_michael", short: "Michael", name: "Michael", gender: "Male", tier: "Own", desc: "Warm & natural", free: true, provider: "kokoro" },
  { id: "kokoro-am_onyx", short: "Onyx", name: "Dominic", gender: "Male", tier: "Own", desc: "American", free: true, provider: "kokoro" },
  { id: "kokoro-am_eric", short: "Eric", name: "Francis", gender: "Male", tier: "Own", desc: "American", free: true, provider: "kokoro" },
  { id: "kokoro-bm_daniel", short: "Daniel", name: "Thomas", gender: "Male", tier: "Own", desc: "British", free: true, provider: "kokoro" },
  { id: "kokoro-af_heart", short: "Heart", name: "Agnes", gender: "Female", tier: "Own", desc: "American", free: true, provider: "kokoro" },
  { id: "kokoro-af_bella", short: "Bella", name: "Lucy", gender: "Female", tier: "Own", desc: "American", free: true, provider: "kokoro" },
  { id: "kokoro-bf_emma", short: "Emma", name: "Margaret", gender: "Female", tier: "Own", desc: "British", free: true, provider: "kokoro" },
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

/** The groups the pickers offer: the Google voices. Our own voices stay in the list
 *  above but aren't offered, so a saved choice of one gives way to the default voice. */
export const VOICE_TIERS: VoiceTier[] = ["Neural2", "Chirp3-HD", "Studio"];

/** True for a voice the pickers offer. */
export function isOfferedVoice(id: string): boolean {
  return VOICES.some((v) => v.id === id && VOICE_TIERS.includes(v.tier));
}

/** The everyday Google voice that reads in place of one of ours when our server can't: a man for a man, a woman for a woman. */
export function standInVoice(id: string): string {
  return VOICES.find((v) => v.id === id)?.gender === "Female" ? "en-US-Neural2-C" : GOOGLE_DEFAULT_VOICE;
}

// Said in plain words: the tier ids are the voice provider's product names.
export const TIER_NAME: Record<VoiceTier, string> = {
  "Own": "Natural voices",
  "Neural2": "Everyday voices",
  "Chirp3-HD": "Most lifelike voices",
  "Studio": "Storyteller voices",
};

export const TIER_NOTE: Record<VoiceTier, string> = {
  "Own": "Plain and unhurried",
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
