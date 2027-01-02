// Render scripture passages from the public-domain Douay–Rheims (server-side).
//
// Given a USCCB-style citation (e.g. "Lk 13:10-17", "Ps 68:2 and 4, 6-7ab")
// we resolve the book, expand the verse ranges, move them to the Douay–Rheims
// numbering (see versification.ts), and return the DRA text. If the citation can't
// be resolved, or it runs through a verse the source file lost, we return null and
// the caller keeps the original.

import draData from "@/data/dra.json";
import { PARAGRAPH, SCRAP, SENTENCE_END } from "./bibleText";
import { douayPassage, toDouay, type Ref } from "./versification";

type Bible = Record<string, Record<string, Record<string, string>>>;
const DRA = draData as Bible;

// The upstream file stands this text in for verses it lost. scripts/build-dra.mjs
// and scripts/dra-repairs.mjs restore them all today; never show it to a reader if
// a rebuild brings one back.
const PLACEHOLDER = "dummy verses inserted by amos";

// Normalised USCCB/NAB abbreviation → Douay–Rheims book name used in the data.
const BOOK_MAP: Record<string, string> = {
  gn: "Genesis", gen: "Genesis",
  ex: "Exodus", exod: "Exodus",
  lv: "Leviticus", lev: "Leviticus",
  nm: "Numbers", num: "Numbers",
  dt: "Deuteronomy", deut: "Deuteronomy",
  jos: "Joshua", josh: "Joshua",
  jgs: "Judges", judg: "Judges",
  ru: "Ruth", ruth: "Ruth",
  "1sm": "1 Samuel", "1sam": "1 Samuel",
  "2sm": "2 Samuel", "2sam": "2 Samuel",
  "1kgs": "1 Kings", "2kgs": "2 Kings",
  "1chr": "1 Chronicles", "2chr": "2 Chronicles",
  ezr: "Ezra", ezra: "Ezra",
  neh: "Nehemiah",
  tb: "Tobit", tob: "Tobit",
  jdt: "Judith",
  est: "Esther", esth: "Esther",
  "1mc": "1 Maccabees", "1macc": "1 Maccabees", "1mac": "1 Maccabees",
  "2mc": "2 Maccabees", "2macc": "2 Maccabees",
  jb: "Job", job: "Job",
  ps: "Psalm", pss: "Psalm", psalm: "Psalm", psalms: "Psalm",
  prv: "Proverbs", prov: "Proverbs",
  eccl: "Ecclesiastes", qoh: "Ecclesiastes",
  sg: "Song of Solomon", song: "Song of Solomon", ct: "Song of Solomon",
  wis: "Wisdom",
  sir: "Sirach", ecclus: "Sirach",
  is: "Isaiah", isa: "Isaiah",
  jer: "Jeremiah",
  lam: "Lamentations",
  bar: "Baruch",
  ez: "Ezekiel", ezek: "Ezekiel",
  dn: "Daniel", dan: "Daniel",
  hos: "Hosea",
  jl: "Joel", joel: "Joel",
  am: "Amos", amos: "Amos",
  ob: "Obadiah", obad: "Obadiah",
  jon: "Jonah", jonah: "Jonah",
  mi: "Micah", mic: "Micah",
  na: "Nahum", nah: "Nahum",
  hb: "Habakkuk", hab: "Habakkuk",
  zep: "Zephaniah", zeph: "Zephaniah",
  hg: "Haggai", hag: "Haggai",
  zec: "Zechariah", zech: "Zechariah",
  mal: "Malachi",
  mt: "Matthew", matt: "Matthew",
  mk: "Mark", mark: "Mark",
  lk: "Luke", luke: "Luke",
  jn: "John", john: "John",
  acts: "Acts",
  rom: "Romans",
  "1cor": "1 Corinthians", "2cor": "2 Corinthians",
  gal: "Galatians",
  eph: "Ephesians",
  phil: "Philippians", php: "Philippians",
  col: "Colossians",
  "1thes": "1 Thessalonians", "1thess": "1 Thessalonians",
  "2thes": "2 Thessalonians", "2thess": "2 Thessalonians",
  "1tm": "1 Timothy", "1tim": "1 Timothy",
  "2tm": "2 Timothy", "2tim": "2 Timothy",
  ti: "Titus", tit: "Titus",
  phlm: "Philemon",
  heb: "Hebrews",
  jas: "James",
  "1pt": "1 Peter", "1pet": "1 Peter",
  "2pt": "2 Peter", "2pet": "2 Peter",
  "1jn": "1 John", "1john": "1 John",
  "2jn": "2 John", "2john": "2 John",
  "3jn": "3 John", "3john": "3 John",
  jude: "Jude",
  rv: "Revelation", rev: "Revelation",
};

const normalise = (s: string) => s.toLowerCase().replace(/[.\s]/g, "");

// Citations don't always use the USCCB abbreviation — the representative fallback
// readings name books in full ("Isaiah 55 · 1–3") — so accept the full names too.
const FULL_NAMES: Record<string, string> = {};
for (const name of Object.values(BOOK_MAP)) FULL_NAMES[normalise(name)] = name;

function resolveBook(token: string): string | null {
  const key = normalise(token);
  return BOOK_MAP[key] ?? FULL_NAMES[key] ?? null;
}

/** Resolve a Lectionary book abbreviation to a full book name . */
export function bookName(token: string): string | null {
  return resolveBook(token);
}

function lastVerse(book: string, chapter: number): number {
  const ch = DRA[book]?.[String(chapter)];
  if (!ch) return 0;
  return Math.max(0, ...Object.keys(ch).map(Number));
}

/**
 * Expand a citation into an ordered list of (chapter, verse) refs, in the
 * citation's own numbering. A verse marked "9*" keeps its first sentence only.
 */
export function parseRefs(cite: string): { book: string; refs: Ref[] } | null {
  const m = cite.trim().match(/^((?:[1-4]\s)?[A-Za-z]+)\s+(.+)$/);
  if (!m) return null;
  const book = resolveBook(m[1]);
  if (!book || !DRA[book]) return null;

  // Normalise: drop sub-verse letters ("6-7ab" → "6-7"), "and" → comma.
  const body = m[2]
    .replace(/—|–/g, "-")
    .replace(/\band\b/gi, ",")
    .replace(/([0-9])[a-z]+/gi, "$1")
    .replace(/\s+/g, "");

  const refs: Ref[] = [];
  let chapter = 0;
  for (const tokenRaw of body.split(/[,;]/)) {
    const firstSentence = tokenRaw.endsWith("*");
    const token = tokenRaw.replace("*", "").trim();
    if (!token) continue;

    // Cross-chapter range, e.g. "1:1-2:2", or "25-14:1" after "13:1-2,".
    const cross = token.match(/^(?:(\d+):)?(\d+)-(\d+):(\d+)$/);
    if (cross) {
      const c1 = Number(cross[1] ?? chapter);
      const [v1, c2, v2] = cross.slice(2).map(Number);
      if (!c1) continue;
      for (let c = c1; c <= c2; c++) {
        const start = c === c1 ? v1 : 1;
        const end = c === c2 ? v2 : lastVerse(book, c);
        for (let v = start; v <= end; v++) refs.push({ chapter: c, verse: v });
      }
      chapter = c2;
      continue;
    }

    // "C:Vstart-Vend" or "C:V" — sets the working chapter.
    const withChapter = token.match(/^(\d+):(.+)$/);
    const versePart = withChapter ? withChapter[2] : token;
    if (withChapter) chapter = Number(withChapter[1]);
    if (!chapter) continue;

    const range = versePart.match(/^(\d+)-(\d+)$/);
    if (range) {
      for (let v = Number(range[1]); v <= Number(range[2]); v++) refs.push({ chapter, verse: v });
    } else if (/^\d+$/.test(versePart)) {
      refs.push({ chapter, verse: Number(versePart), ...(firstSentence ? { firstSentence } : {}) });
    }
  }

  return refs.length ? { book, refs } : null;
}

// The Douay–Rheims prints a psalm's heading inside its first verse ("A psalm for
// David. The Lord ruleth me…"). The Lectionary leaves headings out.
const PSALM_HEADING =
  /^(?:(?:Unto the end|An? (?:psalm|canticle|prayer)|The (?:psalm|prayer|praise|inscription)|For (?:David|the same David|the sons of Core)|To David|On the first day|Understanding for|Of the sons of|Alleluia)[^.]*\.\s*)+/;

/** Lamentations 1 to 4 print a Hebrew letter ahead of each verse ("Aleph. How doth…"). They number the verses, and aren't read. */
export const withoutHebrewLetter = (book: string, text: string) => (book === "Lamentations" ? text.replace(/^[A-Z][a-z]+\. (?=[A-Z])/, "") : text);

/** One verse as read at Mass, or null if this edition doesn't have it. */
function verseText(book: string, { chapter, verse, firstSentence }: Ref): string | null {
  let text = DRA[book]?.[String(chapter)]?.[String(verse)];
  if (!text) return null;
  text = withoutHebrewLetter(book, text);
  if (book === "Psalm" && verse === 1) text = text.replace(PSALM_HEADING, "");
  if (firstSentence) text = text.match(/^.*?[.?!]/)?.[0] ?? text;
  return text;
}

export interface Rendered {
  text: string;
  /** The same text in paragraphs: a new one where the citation leaves verses out, at a new
   *  chapter, and at the end of a sentence once a paragraph has run long enough. */
  paras: string[];
  book: string;
  chapter: number;
}

/** A whole book as the Bible tab prints it: chapters in order, each a list of its verses. */
export function bookVerses(book: string): string[][] {
  const chapters = DRA[book] ?? {};
  return Object.keys(chapters).map(Number).sort((a, b) => a - b).map((c) =>
    Object.keys(chapters[c]).map(Number).sort((a, b) => a - b).map((v) => withoutHebrewLetter(book, chapters[c][v])));
}

/** Render a citation as Douay–Rheims text, or null if it can't be resolved. */
export function renderPassage(cite: string): Rendered | null {
  const rewritten = douayPassage(cite);
  const parsed = parseRefs(rewritten ?? cite);
  if (!parsed) return null;
  const { book, refs } = parsed;
  const verses = rewritten ? refs : refs.flatMap((r) => toDouay(book, r));
  const lines: string[] = [];
  const paras: { text: string; cut: boolean }[] = [];
  let previous = "";
  let last: Ref | null = null;
  for (const ref of verses) {
    const id = `${ref.chapter}:${ref.verse}`;
    if (id === previous) continue; // "2-3, 3-4", or two verses this edition prints as one
    previous = id;
    const text = verseText(book, ref);
    if (text === PLACEHOLDER) return null;
    if (!text) continue;
    lines.push(text);
    const cut = !last || ref.chapter !== last.chapter || ref.verse !== last.verse + 1;
    const open = paras[paras.length - 1];
    if (!open || cut || (open.text.length >= PARAGRAPH && SENTENCE_END.test(open.text))) paras.push({ text, cut });
    else open.text += ` ${text}`;
    last = ref;
  }
  if (!lines.length) return null;
  const end = paras[paras.length - 1];
  if (paras.length > 1 && !end.cut && end.text.length < SCRAP) {
    paras.pop();
    paras[paras.length - 1].text += ` ${end.text}`;
  }
  return { text: lines.join(" "), paras: paras.map((x) => x.text), book, chapter: refs[0].chapter };
}

/** Render a single verse (used for the psalm refrain). */
export function renderVerse(book: string, chapter: number, verse: number): string | null {
  const text = DRA[book]?.[String(chapter)]?.[String(verse)];
  return text && text !== PLACEHOLDER ? withoutHebrewLetter(book, text) : null;
}
