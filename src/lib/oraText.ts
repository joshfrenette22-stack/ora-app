// Tells Ora's own words from anyone else's (server-side only).
//
// The app sends the words to read aloud in the address, and new audio costs money,
// so the server only reads what one of Ora's own pages would send: the fixed
// prayers and books, the Mass readings around today, and today's saint. Every text
// is built by the same code the pages use, and must match in full.
//
// Something new to read aloud has to be added here too, or it will be read by the
// listener's own device instead of the chosen voice.

import { AUXILIUM_CONCLUDING, AUXILIUM_DAILY, AUXILIUM_PROPERS, auxBlockSpeech } from "@/data/auxilium";
import { DEVOTIONS } from "@/data/content";
import { HOLY_FACE_STEPS } from "@/data/holyFace";
import { OFFICE } from "@/data/office";
import { PRACTICE_LOVE, chapterSegments } from "@/data/practiceLove";
import { PRAYER_CATALOG } from "@/data/prayers";
import { isTodaySomewhere } from "./liturgical";
import type { Section } from "./lectionary";
import { FIRST_PAINT_SAINT, lifeSpeech, officeSpeech, PREVIEW_TEXT, readingSpeech } from "./narration";
import { readingsForDate, type DailyReadings } from "./readings";
import { buildSteps, SET_KEYS } from "./rosarySteps";

const DAY = 86_400_000;
const setOf = (texts: (string | null | undefined)[]) =>
  new Set(texts.map((t) => t?.trim()).filter((t): t is string => !!t));

/** Every reading of one Mass, as the readings page speaks it. */
function massSpeeches(r: DailyReadings): string[] {
  if (r.parts) return r.parts.map((p) => readingSpeech(p.section, p.reading));
  return (["first", "psalm", "second", "gospel"] as Section[]).flatMap((s) => {
    const reading = r[s];
    return reading ? [readingSpeech(s, reading)] : [];
  });
}

let fixed: Set<string> | undefined;

/** The words that never change: prayers, devotions, the Office, the audiobook. */
export function fixedTexts(): Set<string> {
  return (fixed ??= setOf([
    PREVIEW_TEXT,
    ...PRAYER_CATALOG.map((p) => p.text),
    ...SET_KEYS.flatMap((k) => buildSteps(k).map((s) => s.speech)),
    ...Object.values(OFFICE).flatMap((parts) => parts.map(officeSpeech)),
    ...Object.values(DEVOTIONS).flatMap((d) => (d.blocks as readonly { type: string; text?: string }[]).map((b) => b.text)),
    ...HOLY_FACE_STEPS.map((s) => s.speech),
    ...[AUXILIUM_DAILY, ...Object.values(AUXILIUM_PROPERS).map((p) => p.blocks), AUXILIUM_CONCLUDING].flatMap((b) => b.map(auxBlockSpeech)),
    ...PRACTICE_LOVE.chapters.flatMap((c) => chapterSegments(PRACTICE_LOVE, c).map((s) => s.text)),
    // Shown when a day has no readings of its own, or before the day's saint arrives.
    ...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => massSpeeches(readingsForDate(new Date(Date.UTC(2028, 0, 1 + i))))),
    lifeSpeech(FIRST_PAINT_SAINT.name, FIRST_PAINT_SAINT.bio!),
    FIRST_PAINT_SAINT.collect,
  ]));
}

// How far the readings may be from today: yesterday's left open, or a look ahead.
const READINGS_BACK = 7;
const READINGS_AHEAD = 14;

/** Keeps each day's set for a while, so a flood of strange requests costs little. */
const remembered = new Map<string, { until: number; texts: Promise<Set<string>> }>();
function remember(key: string, minutes: number, make: () => Promise<Set<string>>): Promise<Set<string>> {
  const now = Date.now();
  for (const [k, v] of remembered) if (v.until < now) remembered.delete(k);
  let entry = remembered.get(key);
  if (!entry) {
    entry = { until: now + minutes * 60_000, texts: make() };
    entry.texts.catch(() => remembered.delete(key));
    remembered.set(key, entry);
  }
  return entry.texts;
}

async function readingTexts(date: Date): Promise<Set<string>> {
  // Loaded only when needed: they bring the whole Bible with them.
  const [{ massDay }, { getDailyReadings }] = await Promise.all([import("./massReadings"), import("./usccb")]);
  const iso = date.toISOString().slice(0, 10);
  const day = massDay(iso);
  // A day that isn't stored is looked up online, so only when it is today.
  if (!day && !isTodaySomewhere(date)) return new Set();
  return remember(`readings ${iso}`, day ? 360 : 10, async () => {
    const masses = await Promise.all((day?.masses ?? [{ key: undefined }]).map((m) => getDailyReadings(date, m.key)));
    return setOf(masses.flatMap(massSpeeches));
  });
}

/** The day's saint, with the written life when there is one. */
function saintTexts(date: Date): Promise<Set<string>> {
  // Remembered only briefly: a life may be written or corrected at any moment.
  return remember(`saint ${date.toISOString().slice(0, 10)}`, 0.5, async () => {
    const [{ saintOfDay }, { savedProfile }, { saintSlug }] = await Promise.all([
      import("./saintOfDay"), import("./savedProfiles"), import("./saintProfile"),
    ]);
    const saint = await saintOfDay(date);
    const profile = saint.rank === "feria" ? null : await savedProfile(saintSlug(saint.name));
    return setOf([
      lifeSpeech(saint.name, saint.bio.trim()),
      saint.collect,
      ...(profile
        ? [
            lifeSpeech(saint.name, (profile.history || profile.summary || saint.bio).trim()),
            profile.contributions,
            profile.feastEngagement,
          ]
        : []),
    ]);
  });
}

/** True when `text` is something Ora itself would read aloud. */
export async function isOraText(text: string, now: Date = new Date()): Promise<boolean> {
  if (fixedTexts().has(text)) return true;

  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  // Nearest days first; almost every request is for today.
  const offsets = Array.from({ length: READINGS_BACK + READINGS_AHEAD + 1 }, (_, i) => i - READINGS_BACK)
    .sort((a, b) => Math.abs(a) - Math.abs(b));
  for (const d of offsets) {
    if ((await readingTexts(new Date(today + d * DAY)).catch(() => null))?.has(text)) return true;
  }
  for (const d of [0, -1, 1]) {
    if ((await saintTexts(new Date(today + d * DAY)).catch(() => null))?.has(text)) return true;
  }
  return false;
}
