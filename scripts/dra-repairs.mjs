// Structural repairs to the public-domain Douay–Rheims in src/data/dra.json.
//
// dra-corrections.mjs fixes single words. This file fixes whole chapters that the
// upstream scans lost or filed under the wrong number, so that a lectionary
// citation opens the passage it names:
//
//   • Psalms 119–150 sat one or two numbers too high ("120" held Psalm 119, "150"
//     held Psalm 148), so every citation in that range opened the wrong psalm.
//   • Psalms 10, 11, 55, 114 and 115 were cut short, mixed together or doubled.
//   • Genesis 18 and 49, Numbers 7, Deuteronomy 11 and 26, Joshua 2, Job 39, Amos 9 and Judith 4
//     were missing verses or had been renumbered around a gap.
//   • Baruch was missing altogether.
//   • A few dozen verses began with a stray verse number (",31And…") or read "0 Lord"
//     with a zero for "O Lord".
//
// The replacement text is the same public-domain Douay–Rheims–Challoner, extracted
// from scrollmapper/bible_databases (DRC) into scripts/sources/dra-drc-extract.json.
//
// Nineteen verses that lost words in the scans come from Project Gutenberg's copy of the
// same edition (ebook 1581), in scripts/sources/dra-gutenberg-extract.json. In five
// chapters one verse number had been skipped, so every later verse sat one too high.
//
// Run directly to patch the committed src/data/dra.json in place (safe to re-run):
//   node scripts/dra-repairs.mjs

import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const DRC = JSON.parse(readFileSync(new URL("./sources/dra-drc-extract.json", import.meta.url), "utf8"));
const WHOLE = JSON.parse(readFileSync(new URL("./sources/dra-gutenberg-extract.json", import.meta.url), "utf8"));
/** Chapters whose count jumps over one number: the text is all there. */
const SKIPPED = [["Exodus", 28, 43], ["1 Chronicles", 21, 9], ["2 Chronicles", 4, 2], ["2 Chronicles", 30, 2], ["Ezekiel", 43, 9]];
const VULGATE = DRC["Psalm (Vulgate numbering)"];

/** Verses `from`–`to` of a chapter, renumbered to start at `at`. */
function slice(chapter, from, to, at = 1) {
  const out = {};
  for (let v = from; v <= to; v++) out[v - from + at] = chapter[v];
  return out;
}

export function applyRepairs(bible) {
  const ps = bible.Psalm;

  // The end of the Psalter. "152" only exists while the numbering is still wrong.
  if (ps["152"]) {
    const old = { ...ps };
    for (let n = 119; n <= 146; n++) ps[n] = old[n + 1];
    ps[147] = { ...old[148], ...slice(VULGATE[147], 1, 9, 12) };
    for (const n of [148, 149, 150]) ps[n] = old[n + 2];
    delete ps[151];
    delete ps[152];
    ps[142][4] = VULGATE[141][4]; // the scan ran 142:4 into its neighbours
  }

  // Psalms the scan jumbled.
  ps[10] = slice(VULGATE[9], 22, 39);
  ps[11] = VULGATE[10];
  ps[55] = VULGATE[54];
  ps[114] = slice(VULGATE[113], 1, 8);
  ps[115] = slice(VULGATE[113], 9, 26);

  // Other chapters with lost verses, and the book the scans left out.
  for (const [book, chapter] of [
    ["Genesis", 18], ["Genesis", 49], ["Numbers", 7], ["Deuteronomy", 11], ["Deuteronomy", 26], ["Joshua", 2],
    ["Job", 39], ["Amos", 9], ["Judith", 4],
  ]) bible[book][chapter] = DRC[book][chapter];
  bible.Baruch = DRC.Baruch;

  for (const [book, chapter, gap] of SKIPPED) {
    const verses = bible[book][chapter];
    if (verses[gap]) continue; // already counted right
    bible[book][chapter] = Object.fromEntries(Object.entries(verses).map(([v, text]) => [v > gap ? v - 1 : v, text]));
  }
  for (const [book, chapters] of Object.entries(WHOLE))
    for (const [chapter, verses] of Object.entries(chapters)) Object.assign(bible[book][chapter], verses);

  for (const chapters of Object.values(bible))
    for (const verses of Object.values(chapters))
      for (const [v, text] of Object.entries(verses))
        verses[v] = text.replace(/^[, ]*\d+ ?(?=[A-Za-z(])/, "").replace(/(^|\s)0 (?=[A-Za-z])/g, "$1O ");
  return bible;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const path = new URL("../src/data/dra.json", import.meta.url);
  const bible = applyRepairs(JSON.parse(readFileSync(path, "utf8")));
  writeFileSync(path, JSON.stringify(bible));
  console.log("Repaired src/data/dra.json");
}
