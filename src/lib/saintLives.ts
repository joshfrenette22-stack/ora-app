// The written lives in src/data/saintLives.json (server-side only: they are large).
//
// Every entry was written for Ora in its own words and checked against the pages it
// names as its sources. Keys are the celebration's name in src/data/lectionary.json.
// scripts/check-church-days.mjs fails if a named day has no life.

import data from "@/data/saintLives.json";
import { renderPassage } from "./dra";
import type { SaintEntry } from "./dayTypes";

interface StoredLife extends Omit<SaintEntry, "name" | "verse"> {
  /** The everyday name, without titles: "Saint Hilary". */
  short: string;
  /** A Bible reference; the words come from the bundled Douay-Rheims. */
  verse: string;
}
const LIVES = data as Record<string, StoredLife>;

const plain = (name: string) =>
  name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^(the|saints?|blessed)\s+/, "").replace(/[^a-z ]/g, "");

let index: Map<string, string> | undefined;

/** The stored key for a celebration, also when a calendar spells it a little differently. */
function keyFor(name: string): string | undefined {
  if (LIVES[name]) return name;
  if (!index) {
    index = new Map();
    for (const [key, life] of Object.entries(LIVES)) {
      index.set(plain(key), key);
      index.set(plain(life.short), key);
    }
  }
  return index.get(plain(name)) ?? index.get(plain(name.split(",")[0]));
}

/** "Saint Hilary" for "Saint Hilary, Bishop and Doctor of the Church". */
export function shortName(name: string): string {
  const key = keyFor(name);
  return key ? LIVES[key].short : name;
}

export function saintEntry(name: string): SaintEntry | null {
  const key = keyFor(name);
  if (!key) return null;
  const { short, verse, ...rest } = LIVES[key];
  // A verse that runs on into the next one ends with a comma or a colon here.
  const text = verse && renderPassage(verse)?.text.replace(/[:;,]$/, ".");
  return { ...rest, name: short, verse: text ? { text, cite: verse } : null };
}
