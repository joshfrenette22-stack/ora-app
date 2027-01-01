// What is written for particular dates, in src/data/dayLives.json (server-side only).
//
// A weekday when the bishops' calendar names no one gets a saint the Church remembers
// on that date. A Sunday, a day of Holy Week or of the Easter octave gets a note on the
// Gospel read at Mass. Like the lives in saintLives.json, every entry was written for
// Ora in its own words and checked against the pages it names as its sources.
// scripts/check-church-days.mjs fails if a day of the stored year has neither.

import data from "@/data/dayLives.json";
import { renderPassage } from "./dra";
import type { SaintEntry } from "./dayTypes";

interface StoredDayLife extends Omit<SaintEntry, "name" | "verse"> {
  kind: "saint" | "gospel";
  /** A saint's everyday name: "Saint Benedict Biscop". A Gospel note is named for its day. */
  short?: string;
  /** A Bible reference; the words come from the bundled Douay-Rheims. */
  verse: string;
}
const DAYS = data as Record<string, StoredDayLife>;

export interface DayLife { kind: "saint" | "gospel"; entry: SaintEntry }

/** What was written for this date ("2027-01-12"), if anything. */
export function dayLife(iso: string, dayName: string): DayLife | null {
  const stored = DAYS[iso];
  if (!stored) return null;
  const { kind, short, verse, ...rest } = stored;
  // A verse that runs on into the next one ends with a comma or a colon here.
  const text = verse && renderPassage(verse)?.text.replace(/[:;,]$/, ".");
  return { kind, entry: { ...rest, name: short ?? dayName, verse: text ? { text, cite: verse } : null } };
}
