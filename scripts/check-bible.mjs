// Checks the Bible tab: every book is there with its chapters, no verse is missing or empty,
// the voice will read every paragraph, and typed places and words are found.
// Run with: node scripts/check-bible.mjs

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "./ts-hooks.mjs";

const { BOOKS, placeOf, chapterAfter, olderPsalm } = await import("../src/lib/bibleBooks.ts");
const { chapterPieces } = await import("../src/lib/bibleText.ts");
const { bookVerses } = await import("../src/lib/dra.ts");
const { isOraText } = await import("../src/lib/oraText.ts");
const DRA = JSON.parse(readFileSync(new URL("../src/data/dra.json", import.meta.url), "utf8"));

assert.equal(BOOKS.length, 73);
assert.deepEqual(BOOKS.map((b) => b.name).sort(), Object.keys(DRA).sort());
assert.equal(new Set(BOOKS.map((b) => b.slug)).size, 73);

const text = new Map();
let verses = 0, pieces = 0, longest = 0;
for (const book of BOOKS) {
  const chapters = bookVerses(book.name);
  text.set(book.slug, chapters);
  assert.equal(chapters.length, book.chapters, book.name);
  for (const [i, lines] of chapters.entries()) {
    const where = `${book.name} ${i + 1}`;
    // The list stands for verses 1, 2, 3…: a number left out would shift every one after it.
    assert.deepEqual(Object.keys(DRA[book.name][i + 1]).map(Number).sort((a, b) => a - b), lines.map((_, v) => v + 1), where);
    for (const [v, line] of lines.entries()) assert.ok(line.trim().length > 3, `${where}:${v + 1}`);
    const paras = chapterPieces(book, i + 1, lines);
    assert.equal(paras.slice(1).map((p) => p.text).join(" "), lines.join(" "), where);
    for (const p of paras) { assert.ok(await isOraText(p.text), `${where}: not read aloud`); longest = Math.max(longest, p.text.length); }
    verses += lines.length;
    pieces += paras.length;
  }
}
assert.ok(!(await isOraText("In the beginning God created heaven, and something I made up.")));

// Places
const at = (typed) => { const p = placeOf(typed); return p && [p.book.slug, p.chapter, p.verse].filter(Boolean).join("/"); };
for (const [typed, place] of [["John 3:16", "john/3/16"], ["1 cor 13", "1-corinthians/13"], ["1john 4:8", "1-john/4/8"], ["psalm 23", "psalms/23"], ["Ps. 51", "psalms/51"],
  ["Saint Luke 2", "luke/2"], ["song of songs 2", "song-of-solomon/2"], ["genesis", "genesis"], ["John 22", null], ["living water", null], ["Exodus 0", null]]) assert.equal(at(typed), place, typed);
let steps = 1;
for (let p = { book: BOOKS[0], chapter: 1 }; (p = chapterAfter(p.book, p.chapter)); ) steps++;
assert.equal(steps, BOOKS.reduce((n, b) => n + b.chapters, 0));
assert.equal(olderPsalm(23), 22);
assert.equal(olderPsalm(150), null);

// Words
globalThis.fetch = async (url) => Response.json(text.get(url.match(/text\/(.+)\.json$/)[1]));
const { searchBible, snippet } = await import("../src/lib/bibleSearch.ts");
const look = async (typed) => { let last; await searchBible(typed, new AbortController().signal, (f) => { last = f; }); assert.equal(last.looking, null); return last; };
assert.equal((await look("living water")).together.length, 15);
assert.equal((await look("The Lord ruleth me")).together[0].book.name, "Psalm");
assert.equal((await look("zzz")).together.length, 0);
assert.ok((await look("shepherd green")).together.length === 0);
assert.deepEqual(snippet("And found living water.", "living water").filter(([, on]) => on).map(([t]) => t), ["living", "water"]);

console.log(`OK: 73 books, ${steps} chapters, ${verses.toLocaleString("en-US")} verses, ${pieces.toLocaleString("en-US")} passages the voice will read (the longest ${longest} letters); places and words are found.`);
