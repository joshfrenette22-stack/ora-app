// Where the reader is in the Bible, the chapters read and the verses kept. All of it stays
// on the phone, under one key. "Delete my data" removes it (settings/delete).

import { useSyncExternalStore } from "react";
import { BOOKS, bookOf, chapterAfter, type Book } from "./bibleBooks";

export const BIBLE_KEY = "pw-bible";

export interface KeptVerse { book: string; chapter: number; verse: number; text: string }
interface Saved {
  /** The chapter last opened to be read, and the verse at the top of the page. */
  place: { book: string; chapter: number; verse: number } | null;
  /** Chapters read, by book. */
  read: Record<string, number[]>;
  /** Newest first. */
  kept: KeptVerse[];
}

const NOTHING: Saved = { place: null, read: {}, kept: [] };
const listeners = new Set<() => void>();
let raw: string | null = null, saved: Saved = NOTHING;

function readSaved(): Saved {
  try {
    const now = localStorage.getItem(BIBLE_KEY);
    if (now !== raw) { raw = now; saved = now ? { ...NOTHING, ...JSON.parse(now) } : NOTHING; }
  } catch { /* nothing kept, or storage is off: what is in memory stands */ }
  return saved;
}

function save(change: Partial<Saved>) {
  saved = { ...readSaved(), ...change };
  try { raw = JSON.stringify(saved); localStorage.setItem(BIBLE_KEY, raw); } catch { /* storage is off or full */ }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  window.addEventListener("storage", l);
  return () => { listeners.delete(l); window.removeEventListener("storage", l); };
};
/** Null until the page is on the phone: the server can't know. */
export const useBibleSaved = (): Saved | null => useSyncExternalStore(subscribe, readSaved, () => null);
export const savedPlace = () => readSaved().place;

export function keepPlace(book: Book, chapter: number, verse: number) {
  const at = readSaved().place;
  if (at?.book !== book.slug || at.chapter !== chapter || at.verse !== verse) save({ place: { book: book.slug, chapter, verse } });
}

export function markChapterRead(book: Book, chapter: number) {
  const { read } = readSaved(), had = read[book.slug] ?? [];
  if (!had.includes(chapter)) save({ read: { ...read, [book.slug]: [...had, chapter].sort((a, b) => a - b) } });
}

const same = (a: KeptVerse, b: Omit<KeptVerse, "text">) => a.book === b.book && a.chapter === b.chapter && a.verse === b.verse;
export const isKept = (all: Saved | null, v: Omit<KeptVerse, "text">) => !!all?.kept.some((k) => same(k, v));
export function toggleKept(v: KeptVerse) {
  const { kept } = readSaved();
  save({ kept: kept.some((k) => same(k, v)) ? kept.filter((k) => !same(k, v)) : [v, ...kept] });
}

export type CarryOn =
  | { kind: "on"; book: Book; chapter: number; verse: number }
  | { kind: "end"; finished: Book; next: Book | null };

/** What "Carry on" opens: the same chapter, the one after it once it is read, or the book
 *  after this one when the whole book is read. Null before the Bible has been opened. */
export function carryOn({ place, read }: Saved): CarryOn | null {
  const book = bookOf(place?.book);
  if (!place || !book) return null;
  const done = read[book.slug] ?? [];
  if (!done.includes(place.chapter)) return { kind: "on", book, chapter: place.chapter, verse: place.verse };
  if (done.length >= book.chapters && place.chapter === book.chapters) return { kind: "end", finished: book, next: BOOKS[BOOKS.indexOf(book) + 1] ?? null };
  const next = chapterAfter(book, place.chapter);
  return next ? { kind: "on", ...next, verse: 1 } : { kind: "on", book, chapter: place.chapter, verse: 1 };
}
