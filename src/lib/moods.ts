// The music under the voice, by its mood, and which mood goes with what is prayed
// (the board "Matched music"). The sounds are public/music/<mood>.mp3.

import { churchYearDay } from "./churchYear";

export const MOODS = [
  { key: "hopeful", name: "Hopeful", words: "Warm and bright" },
  { key: "peaceful", name: "Peaceful", words: "Slow and still" },
  { key: "majestic", name: "Majestic", words: "Full and grand" },
  { key: "solemn", name: "Solemn", words: "Low and grave" },
  { key: "contrite", name: "Contrite", words: "Tender and humble" },
] as const;
export type Mood = typeof MOODS[number]["key"];

const season = (iso: string) => churchYearDay(new Date(`${iso}T00:00:00Z`)).season;
const sunday = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay() === 0;
const great = (rank?: string) => /solemnity|^feast|sunday/i.test(rank ?? "");

/** The Mass of a day. */
export function moodOfMass(iso: string, rank?: string): Mood {
  const s = season(iso);
  if (s === "Lent" || s === "Triduum") return "solemn";
  return sunday(iso) || great(rank) ? "majestic" : "hopeful";
}

/** An hour of the Liturgy of the Hours, by its key. */
export function moodOfHour(hour: string, iso: string): Mood {
  const s = season(iso);
  if (s === "Triduum") return "solemn";
  if (hour === "night") return "peaceful";
  if (s === "Lent") return "solemn";
  return hour === "morning" ? "hopeful" : hour === "evening" ? "majestic" : "peaceful";
}

export const MOOD_OF_MYSTERIES: Record<"Joyful" | "Luminous" | "Sorrowful" | "Glorious", Mood> = {
  Joyful: "hopeful", Luminous: "peaceful", Sorrowful: "solemn", Glorious: "majestic",
};

/** A book of the Bible, by its group on the contents page. */
export function moodOfBook(group: string): Mood {
  if (/gospel/i.test(group)) return "majestic";
  if (/letter/i.test(group)) return "hopeful";
  return /prophe/i.test(group) ? "solemn" : "peaceful";
}

/** A prayer, by its title. */
export function moodOfPrayer(title: string): Mood {
  if (/contrition|mercy|confiteor|penance/i.test(title)) return "contrite";
  if (/michael|eternal rest|holy face|protection|de profundis/i.test(title)) return "solemn";
  if (/regina|magnificat|glory be|gloria|te deum|benedictus/i.test(title)) return "majestic";
  return /morning/i.test(title) ? "hopeful" : "peaceful";
}
