// A daily ceiling on what new audio can cost (server-side only).
//
// Audio already made is free to play and never counts. Each new clip puts its
// price on the day's tab before it is made, so many requests at once can't slip
// past the ceiling together. When the tab is full, clips not made yet are read by
// the listener's own device until midnight UTC.
//
// TTS_DAILY_BUDGET_USD changes the ceiling.

import { randomUUID } from "node:crypto";
import { listNotes, removeNote, writeNote } from "./serverNotes";
import { GOOGLE_DEFAULT_VOICE, VOICES, type VoiceTier } from "./voices";

const DEFAULT_BUDGET_USD = 10;

// Google's list price per character, before its free monthly allowance.
const USD_PER_CHAR: Record<VoiceTier, number> = {
  "Own": 0, // read on our own voice server
  "Neural2": 16 / 1_000_000,
  "Chirp3-HD": 30 / 1_000_000,
  "Studio": 160 / 1_000_000,
};
const DEAREST = Math.max(...Object.values(USD_PER_CHAR));

export function dailyBudgetUsd(): number {
  const set = Number(process.env.TTS_DAILY_BUDGET_USD);
  return Number.isFinite(set) && set > 0 ? set : DEFAULT_BUDGET_USD;
}

export function clipCostUsd(chars: number, voice = process.env.GOOGLE_TTS_VOICE || GOOGLE_DEFAULT_VOICE): number {
  const v = VOICES.find((x) => x.id === voice);
  if (v?.provider === "kokoro") return 0; // our own server: nothing is charged per character
  return chars * (v && v.provider !== "elevenlabs" ? USD_PER_CHAR[v.tier] : DEAREST);
}

let full = { folder: "", until: 0 }; // this copy of the server saw the tab full; it looks again after `until`

/** Put a new clip on today's tab. Null means it doesn't fit: don't make it. Else its
 *  line on the tab. Throws when the tab can't be read, which says nothing about the day's limit. */
export async function reserveAudio(chars: number, voice?: string, now = new Date()): Promise<string | null> {
  // The time and the price (in millionths of a dollar) are in the name, so one
  // listing adds up the day, and each clip counts only those that came before it.
  const folder = `spend/${now.toISOString().slice(0, 10)}`;
  if (full.folder === folder && Date.now() < full.until) return null;
  const price = Math.ceil(clipCostUsd(chars, voice) * 1_000_000);
  const name = `${Date.now()}-${price}-${randomUUID()}.json`;
  if (!(await writeNote(`${folder}/${name}`, {}))) throw new Error("today's audio tab can't be written");

  const names = await listNotes(folder);
  if (!names) {
    await removeNote(`${folder}/${name}`);
    throw new Error("today's audio tab can't be read");
  }
  const spent = names.reduce((sum, n) => (n < name ? sum + (Number(n.split("-")[1]) || 0) : sum), 0);
  const budget = dailyBudgetUsd() * 1_000_000;
  if (spent + price <= budget) return `${folder}/${name}`;

  await removeNote(`${folder}/${name}`);
  if (spent > budget - 10_000) { // less than a cent left
    full = { folder, until: Date.now() + 60_000 };
    console.warn(`[tts] today's audio budget ($${dailyBudgetUsd()}) is used up`);
  }
  return null;
}

/** Take a clip off the tab: it couldn't be made, so it cost nothing. */
export async function releaseAudio(line: string): Promise<void> {
  await removeNote(line);
}
