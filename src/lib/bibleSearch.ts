// Looking for words in the whole Bible, on the phone: each book is fetched once and kept in
// memory, and what is found is shown as it comes, in the order of the books.

import { BOOKS, type Book } from "./bibleBooks";
import { loadBook } from "./bibleText";

export interface Hit { book: Book; chapter: number; verse: number; text: string }
export interface Found {
  /** Verses with the words together, as typed. */
  together: Hit[];
  /** Verses with every word, in any order. */
  apart: Hit[];
  /** The book being looked in, or null once all are done. */
  looking: Book | null;
}

const plain = (s: string) => s.toLowerCase().replace(/[’‘]/g, "'");
const escaped = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const wordsOf = (typed: string) => plain(typed).match(/[\p{L}\p{N}'-]+/gu) ?? [];

/** Books asked for at once. */
const AT_ONCE = 6;

/** Looks through every book. `onFound` is called as each is done; stop with the signal.
 *  Rejects when a book can't be fetched. */
export async function searchBible(typed: string, signal: AbortSignal, onFound: (found: Found) => void) {
  const words = wordsOf(typed);
  if (!words.length) return;
  // Each word may be the start of a longer one: "water" finds "waters".
  const phrase = new RegExp(`(?<![\\p{L}'])${words.map(escaped).join("[^\\p{L}\\p{N}]+")}`, "u");
  const each = words.map((w) => new RegExp(`(?<![\\p{L}'])${escaped(w)}`, "u"));
  const together: Hit[] = [], apart: Hit[] = [];
  let shown = 0;
  for (const [i, book] of BOOKS.entries()) {
    for (const ahead of BOOKS.slice(i, i + AT_ONCE)) void loadBook(ahead.slug).catch(() => {});
    const text = await loadBook(book.slug);
    if (signal.aborted) return;
    text.forEach((verses, c) => verses.forEach((verse, v) => {
      const line = plain(verse);
      if (!each.every((w) => w.test(line))) return;
      (phrase.test(line) ? together : apart).push({ book, chapter: c + 1, verse: v + 1, text: verse });
    }));
    const last = i === BOOKS.length - 1;
    // Once the books are in memory this runs in an instant: no need to draw every step.
    if (!last && performance.now() - shown < 120) continue;
    shown = performance.now();
    onFound({ together: [...together], apart: [...apart], looking: last ? null : BOOKS[i + 1] });
  }
}

/** The part of a verse around the words found, in pieces: [text, was it looked for]. */
export function snippet(text: string, typed: string): [string, boolean][] {
  const words = wordsOf(typed);
  const any = new RegExp(`(?<![\\p{L}'])(?:${words.map((w) => escaped(w).replace(/'/g, "['’]")).sort((a, b) => b.length - a.length).join("|")})[\\p{L}]*`, "giu");
  const first = text.search(any);
  let from = 0, to = text.length;
  if (text.length > 170 && first >= 0) {
    if (first > 80) from = text.indexOf(" ", first - 70) + 1;
    if (to - from > 170) to = text.lastIndexOf(" ", from + 165);
  }
  const shown = `${from ? "… " : ""}${text.slice(from, to).replace(to < text.length ? /[,;:]$/ : /$^/, "")}${to < text.length ? " …" : ""}`;
  const out: [string, boolean][] = [];
  let at = 0;
  for (const m of shown.matchAll(any)) {
    if (m.index > at) out.push([shown.slice(at, m.index), false]);
    out.push([m[0], true]);
    at = m.index + m[0].length;
  }
  if (at < shown.length) out.push([shown.slice(at), false]);
  return out;
}
