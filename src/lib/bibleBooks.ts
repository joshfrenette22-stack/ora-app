// The 73 books in the Catholic order, for the Bible tab. Small enough for the phone: the
// text itself is fetched a book at a time (lib/bibleText.ts). `node scripts/check-bible.mjs`
// checks these against the text.

import type { PlateKey } from "./plates";

type Group = { name: string; testament: "old" | "new"; plate: PlateKey; books: [name: string, title: string, chapters: number][] };
const GROUPED: Group[] = [
  { name: "The Law", testament: "old", plate: "lectern", books: [
    ["Genesis", "The Book of Genesis", 50],
    ["Exodus", "The Book of Exodus", 40],
    ["Leviticus", "The Book of Leviticus", 27],
    ["Numbers", "The Book of Numbers", 36],
    ["Deuteronomy", "The Book of Deuteronomy", 34],
  ] },
  { name: "History", testament: "old", plate: "lectern", books: [
    ["Joshua", "The Book of Joshua", 24],
    ["Judges", "The Book of Judges", 21],
    ["Ruth", "The Book of Ruth", 4],
    ["1 Samuel", "The First Book of Samuel", 31],
    ["2 Samuel", "The Second Book of Samuel", 24],
    ["1 Kings", "The First Book of Kings", 22],
    ["2 Kings", "The Second Book of Kings", 25],
    ["1 Chronicles", "The First Book of Chronicles", 29],
    ["2 Chronicles", "The Second Book of Chronicles", 36],
    ["Ezra", "The Book of Ezra", 10],
    ["Nehemiah", "The Book of Nehemiah", 13],
    ["Tobit", "The Book of Tobit", 14],
    ["Judith", "The Book of Judith", 16],
    ["Esther", "The Book of Esther", 16],
    ["1 Maccabees", "The First Book of the Maccabees", 16],
    ["2 Maccabees", "The Second Book of the Maccabees", 15],
  ] },
  { name: "Wisdom", testament: "old", plate: "lectern", books: [
    ["Job", "The Book of Job", 42],
    ["Psalm", "The Book of Psalms", 150],
    ["Proverbs", "The Book of Proverbs", 31],
    ["Ecclesiastes", "The Book of Ecclesiastes", 12],
    ["Song of Solomon", "The Song of Solomon", 8],
    ["Wisdom", "The Book of Wisdom", 19],
    ["Sirach", "The Book of Sirach", 51],
  ] },
  { name: "The Prophets", testament: "old", plate: "lectern", books: [
    ["Isaiah", "The Book of Isaiah", 66],
    ["Jeremiah", "The Book of Jeremiah", 52],
    ["Lamentations", "The Lamentations of Jeremiah", 5],
    ["Baruch", "The Book of Baruch", 6],
    ["Ezekiel", "The Book of Ezekiel", 48],
    ["Daniel", "The Book of Daniel", 14],
    ["Hosea", "The Book of Hosea", 14],
    ["Joel", "The Book of Joel", 3],
    ["Amos", "The Book of Amos", 9],
    ["Obadiah", "The Book of Obadiah", 1],
    ["Jonah", "The Book of Jonah", 4],
    ["Micah", "The Book of Micah", 7],
    ["Nahum", "The Book of Nahum", 3],
    ["Habakkuk", "The Book of Habakkuk", 3],
    ["Zephaniah", "The Book of Zephaniah", 3],
    ["Haggai", "The Book of Haggai", 2],
    ["Zechariah", "The Book of Zechariah", 14],
    ["Malachi", "The Book of Malachi", 4],
  ] },
  { name: "The Gospels", testament: "new", plate: "apostle", books: [
    ["Matthew", "The Gospel of Saint Matthew", 28],
    ["Mark", "The Gospel of Saint Mark", 16],
    ["Luke", "The Gospel of Saint Luke", 24],
    ["John", "The Gospel of Saint John", 21],
  ] },
  { name: "The Apostles", testament: "new", plate: "pentecost", books: [
    ["Acts", "The Acts of the Apostles", 28],
  ] },
  { name: "Letters of Saint Paul", testament: "new", plate: "peterpaul", books: [
    ["Romans", "The Letter to the Romans", 16],
    ["1 Corinthians", "The First Letter to the Corinthians", 16],
    ["2 Corinthians", "The Second Letter to the Corinthians", 13],
    ["Galatians", "The Letter to the Galatians", 6],
    ["Ephesians", "The Letter to the Ephesians", 6],
    ["Philippians", "The Letter to the Philippians", 4],
    ["Colossians", "The Letter to the Colossians", 4],
    ["1 Thessalonians", "The First Letter to the Thessalonians", 5],
    ["2 Thessalonians", "The Second Letter to the Thessalonians", 3],
    ["1 Timothy", "The First Letter to Timothy", 6],
    ["2 Timothy", "The Second Letter to Timothy", 4],
    ["Titus", "The Letter to Titus", 3],
    ["Philemon", "The Letter to Philemon", 1],
    ["Hebrews", "The Letter to the Hebrews", 13],
  ] },
  { name: "Other letters", testament: "new", plate: "apostle", books: [
    ["James", "The Letter of Saint James", 5],
    ["1 Peter", "The First Letter of Saint Peter", 5],
    ["2 Peter", "The Second Letter of Saint Peter", 3],
    ["1 John", "The First Letter of Saint John", 5],
    ["2 John", "The Second Letter of Saint John", 1],
    ["3 John", "The Third Letter of Saint John", 1],
    ["Jude", "The Letter of Saint Jude", 1],
  ] },
  { name: "Prophecy", testament: "new", plate: "allsaints", books: [
    ["Revelation", "The Book of Revelation", 22],
  ] },
];

export interface Book {
  /** As in the address and in the saved place: "1-samuel". */
  slug: string;
  /** As in a citation, and in src/data/dra.json: "1 Samuel", "Psalm". */
  name: string;
  /** As in the contents: "Psalms". */
  label: string;
  title: string;
  chapters: number;
  group: string;
  testament: "old" | "new";
  plate: PlateKey;
}

const plural = (name: string) => (name === "Psalm" ? "Psalms" : name);

export const BOOKS: Book[] = GROUPED.flatMap((g) => g.books.map(([name, title, chapters]) => ({
  slug: plural(name).toLowerCase().replace(/ /g, "-"), name, label: plural(name), title, chapters,
  group: g.name, testament: g.testament, plate: g.plate,
})));

export const GROUPS = GROUPED.map((g) => ({ name: g.name, testament: g.testament, books: BOOKS.filter((b) => b.group === g.name) }));

const BY_SLUG = new Map(BOOKS.map((b) => [b.slug, b]));
export const bookOf = (slug: string | undefined): Book | undefined => BY_SLUG.get(slug ?? "");

/** "Chapter 4", or "Psalm 23". */
export const chapterTitle = (book: Book, chapter: number) => (book.name === "Psalm" ? `Psalm ${chapter}` : `Chapter ${chapter}`);
export const chaptersOf = (book: Book) => `${book.chapters} ${book.name === "Psalm" ? "psalms" : book.chapters === 1 ? "chapter" : "chapters"}`;
export const cite = (book: Book, chapter: number, verse?: number) => `${book.name} ${chapter}${verse ? `:${verse}` : ""}`;

/** The chapter after this one, in the next book when this is the last; null after Revelation. */
export function chapterAfter(book: Book, chapter: number): { book: Book; chapter: number } | null {
  if (chapter < book.chapters) return { book, chapter: chapter + 1 };
  const next = BOOKS[BOOKS.indexOf(book) + 1];
  return next ? { book: next, chapter: 1 } : null;
}
export function chapterBefore(book: Book, chapter: number): { book: Book; chapter: number } | null {
  if (chapter > 1) return { book, chapter: chapter - 1 };
  const last = BOOKS[BOOKS.indexOf(book) - 1];
  return last ? { book: last, chapter: last.chapters } : null;
}

/** The psalm's number in the Latin Bible and older missals, where it is simply one less. */
export const olderPsalm = (n: number) => ((n >= 11 && n <= 113) || (n >= 117 && n <= 146) ? n - 1 : null);

// Short forms and older names people type.
const ALSO: Record<string, string> = {
  psalm: "psalms", ps: "psalms", gn: "genesis", ex: "exodus", lv: "leviticus", nm: "numbers", dt: "deuteronomy", jos: "joshua", jgs: "judges",
  tb: "tobit", jdt: "judith", jb: "job", prv: "proverbs", qoheleth: "ecclesiastes", "song of songs": "song-of-solomon", "canticle of canticles": "song-of-solomon", sg: "song-of-solomon",
  ecclesiasticus: "sirach", is: "isaiah", ez: "ezekiel", dn: "daniel", jl: "joel", jon: "jonah", mt: "matthew", mk: "mark", lk: "luke", jn: "john", apocalypse: "revelation", rv: "revelation",
  "1 jn": "1-john", "2 jn": "2-john", "3 jn": "3-john", "1 pt": "1-peter", "2 pt": "2-peter", phil: "philippians", phlm: "philemon", jas: "james", "1 mc": "1-maccabees", "2 mc": "2-maccabees",
  "1 sm": "1-samuel", "2 sm": "2-samuel", "1 kgs": "1-kings", "2 kgs": "2-kings", "1 tm": "1-timothy", "2 tm": "2-timothy", "1 thes": "1-thessalonians", "2 thes": "2-thessalonians",
};

/** Reads "John 3:16", "1 cor 13" or "Psalms" as a place, or null. */
export function placeOf(typed: string): { book: Book; chapter?: number; verse?: number } | null {
  const m = typed.trim().toLowerCase().replace(/\./g, "").replace(/^(saint|st)\s+/, "").match(/^([1-3]?\s*[a-z][a-z ]*?)(?:\s*(\d+)(?:\s*[:, ]\s*(\d+))?)?$/);
  if (!m) return null;
  const name = m[1].replace(/^([1-3])\s*/, "$1 ").trim();
  const chapter = m[2] ? Number(m[2]) : undefined, verse = m[3] ? Number(m[3]) : undefined;
  const book = bookOf(ALSO[name]) ?? BOOKS.find((b) => b.name.toLowerCase() === name || b.label.toLowerCase() === name)
    // Part of a name is enough once a chapter is given: "gen 3".
    ?? (chapter && name.replace(/\d /, "").length > 1 ? BOOKS.find((b) => b.name.toLowerCase().startsWith(name)) : undefined);
  if (!book || (chapter !== undefined && (chapter < 1 || chapter > book.chapters))) return null;
  return { book, chapter, verse };
}
