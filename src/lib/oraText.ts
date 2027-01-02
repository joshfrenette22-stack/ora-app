// Tells Ora's own words from anyone else's (server-side only).
//
// The app sends the words to read aloud in the address, and new audio costs money,
// so the server only reads what one of Ora's own pages would send: the fixed
// prayers and books, and the Mass readings, saint and Hours of the days around today. Every text
// is built by the same code the pages use, and must match in full.
//
// Something new to read aloud has to be added here too, or it will be read by the
// listener's own device instead of the chosen voice.

import { PROTECTION, protBlockSpeech } from "@/data/protection";
import { DEVOTIONS } from "@/data/content";
import { DIVINE_MERCY_STEPS } from "@/data/divineMercy";
import { HOLY_FACE_STEPS } from "@/data/holyFace";
import { PRACTICE_LOVE, chapterSegments } from "@/data/practiceLove";
import { PRAYER_CATALOG } from "@/data/prayers";
import { isTodaySomewhere } from "./liturgical";
import type { Section } from "./lectionary";
import { hourPartSpeech, PREVIEW_TEXT, readingPieces, readingSpeech, saintSpeeches } from "./narration";
import { readingsForDate, type DailyReadings, type Reading } from "./readings";
import { buildSteps, SET_KEYS } from "./rosarySteps";

const DAY = 86_400_000;
const setOf = (texts: (string | null | undefined)[]) =>
  new Set(texts.map((t) => t?.trim()).filter((t): t is string => !!t));

/** Every reading of one Mass, as the readings page speaks it now and as older copies of the app do. */
function massSpeeches(r: DailyReadings): string[] {
  const said = (section: Section, reading: Reading) =>
    [readingSpeech(section, reading), ...readingPieces(section, reading).map((p) => p.text)];
  if (r.parts) return r.parts.flatMap((p) => said(p.section, p.reading));
  return (["first", "psalm", "second", "gospel"] as Section[]).flatMap((s) => {
    const reading = r[s];
    return reading ? said(s, reading) : [];
  });
}

let fixed: Set<string> | undefined;

/** The words that never change: prayers, devotions, the audiobook. */
export function fixedTexts(): Set<string> {
  return (fixed ??= setOf([
    PREVIEW_TEXT,
    ...PRAYER_CATALOG.map((p) => p.text),
    ...SET_KEYS.flatMap((k) => buildSteps(k).map((s) => s.speech)),
    ...Object.values(DEVOTIONS).flatMap((d) => (d.blocks as readonly { type: string; text?: string }[]).map((b) => b.text)),
    ...HOLY_FACE_STEPS.map((s) => s.speech),
    ...DIVINE_MERCY_STEPS.map((s) => s.speech),
    ...PROTECTION.map(protBlockSpeech),
    ...PRACTICE_LOVE.chapters.flatMap((c) => chapterSegments(PRACTICE_LOVE, c).map((s) => s.text)),
    // Shown when a day has no readings of its own.
    ...[0, 1, 2, 3, 4, 5, 6].flatMap((i) => massSpeeches(readingsForDate(new Date(Date.UTC(2028, 0, 1 + i))))),
  ]));
}

// How far a day's readings, saint and Hours may be from today: yesterday's left open, or a look ahead.
const DAYS_BACK = 7;
const DAYS_AHEAD = 14;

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
  const [{ massDay }, { getDailyReadings }] = await Promise.all([import("./massReadings"), import("./dailyReadings")]);
  const iso = date.toISOString().slice(0, 10);
  const day = massDay(iso);
  // A day that isn't stored is looked up online, so only when it is today.
  if (!day && !isTodaySomewhere(date)) return new Set();
  return remember(`readings ${iso}`, day ? 360 : 10, async () => {
    const masses = await Promise.all((day?.masses ?? [{ key: undefined }]).map((m) => getDailyReadings(date, m.key)));
    return setOf(masses.flatMap(massSpeeches));
  });
}

/** The Saints page of a day. The arrows there reach any day, so near ones are allowed too. */
function saintTexts(date: Date): Promise<Set<string>> {
  return remember(`saint ${date.toISOString().slice(0, 10)}`, 360, async () =>
    setOf(saintSpeeches(await (await import("./saintOfDay")).saintOfDay(date)).map((s) => s.text)));
}

/** The Hours page of a day, all seven hours. */
function hoursTexts(date: Date): Promise<Set<string>> {
  return remember(`hours ${date.toISOString().slice(0, 10)}`, 360, async () =>
    setOf((await (await import("./hours")).hoursOfDay(date)).flatMap((h) => [...(h.invitatory ?? []), ...h.parts].map(hourPartSpeech))));
}

let bible: Promise<Set<string>> | undefined;

/** Every chapter of the Bible, divided as the Bible tab reads it. */
function bibleTexts(): Promise<Set<string>> {
  return (bible ??= Promise.all([import("./bibleBooks"), import("./bibleText"), import("./dra")]).then(([{ BOOKS }, { chapterPieces }, { bookVerses }]) =>
    setOf(BOOKS.flatMap((book) => bookVerses(book.name).flatMap((verses, i) => chapterPieces(book, i + 1, verses).map((p) => p.text))))));
}

/** True when `text` is something Ora itself would read aloud. */
export async function isOraText(text: string, now: Date = new Date()): Promise<boolean> {
  if (fixedTexts().has(text)) return true;
  if ((await bibleTexts().catch(() => null))?.has(text)) return true;

  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  // Nearest days first; almost every request is for today.
  const offsets = Array.from({ length: DAYS_BACK + DAYS_AHEAD + 1 }, (_, i) => i - DAYS_BACK)
    .sort((a, b) => Math.abs(a) - Math.abs(b));
  for (const d of offsets) {
    if ((await saintTexts(new Date(today + d * DAY)).catch(() => null))?.has(text)) return true;
    if ((await readingTexts(new Date(today + d * DAY)).catch(() => null))?.has(text)) return true;
    if ((await hoursTexts(new Date(today + d * DAY)).catch(() => null))?.has(text)) return true;
  }
  return false;
}
