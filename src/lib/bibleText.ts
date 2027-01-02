// The Bible as the phone has it: one file to a book (/bible/text/john.json), each chapter a
// list of its verses. And how a chapter is divided to be printed and read aloud: the page
// and the server (lib/oraText.ts) both divide it here, so the voice knows the words.

import { chapterTitle, type Book } from "./bibleBooks";

export type BookText = string[][];

const books = new Map<string, Promise<BookText>>();

export function loadBook(slug: string): Promise<BookText> {
  let text = books.get(slug);
  if (!text) {
    text = fetch(`/bible/text/${slug}.json`).then((r) => {
      if (!r.ok) throw new Error(`Bible: ${r.status}`);
      return r.json() as Promise<BookText>;
    });
    text.catch(() => books.delete(slug)); // ask again next time
    books.set(slug, text);
  }
  return text;
}

/** Letters a paragraph runs to before the next sentence-ending verse closes it: about half a minute aloud. */
export const PARAGRAPH = 420;
/** What is left at the end is joined to the paragraph before it when it's shorter than this. */
export const SCRAP = 140;
export const SENTENCE_END = /[.?!]["”’')\]]*$/;
/** A list of names can run on with no full stop: it is broken at a verse all the same. */
const TOO_LONG = 1100;

export interface ChapterPiece {
  text: string;
  /** Seconds of quiet after it. */
  rest: number;
  /** The first and last verse in it; 0 in the opening, which says the headings. */
  from: number;
  to: number;
}

/** A chapter as it is printed and heard: its headings, then a paragraph at a time. */
export function chapterPieces(book: Book, chapter: number, verses: string[]): ChapterPiece[] {
  const paras: ChapterPiece[] = [];
  verses.forEach((text, i) => {
    const open = paras[paras.length - 1];
    if (!open || (open.text.length >= PARAGRAPH && SENTENCE_END.test(open.text)) || open.text.length >= TOO_LONG) {
      paras.push({ text, rest: 1.4, from: i + 1, to: i + 1 });
    } else { open.text += ` ${text}`; open.to = i + 1; }
  });
  const end = paras[paras.length - 1];
  if (paras.length > 1 && end.text.length < SCRAP) {
    paras.pop();
    const last = paras[paras.length - 1];
    last.text += ` ${end.text}`;
    last.to = end.to;
  }
  return [{ text: `${book.title}. ${chapterTitle(book, chapter)}.`, rest: 1.1, from: 0, to: 0 }, ...paras];
}
