// Where the Douay–Rheims numbers a passage differently from the Lectionary.
//
// Citations follow the Lectionary for Mass, which uses the New American Bible's
// numbering (Hebrew numbering for most of the Old Testament). The Douay–Rheims
// follows the Vulgate, so in some chapters the same words carry another verse
// number, and in a few they sit in another chapter. Looking the citation up as
// printed would open the wrong verses, so every lookup goes through here first.
//
// The psalms are already keyed by Hebrew psalm number in dra.json; only the few
// verse differences inside them are listed.
//
// Checked against every citation in src/data/lectionary.json by
// scripts/check-lectionary.mjs.

export interface Ref {
  chapter: number;
  verse: number;
  /** Keep only the first sentence of this verse; the rest belongs to the next passage. */
  firstSentence?: boolean;
}

/** [chapter, first verse, last verse, Douay chapter, offset to add to the verse]. */
type Shift = [number, number, number, number, number];

const SHIFTS: Record<string, Shift[]> = {
  Genesis: [[32, 1, 1, 31, 54], [32, 2, 33, 32, -1], [50, 23, 26, 50, -1]],
  Exodus: [[40, 16, 38, 40, -2]],
  Numbers: [[13, 1, 33, 13, 1]],
  Isaiah: [[8, 23, 23, 9, -22], [9, 1, 20, 9, 1], [45, 24, 25, 45, 1], [64, 1, 11, 64, 1]],
  Daniel: [[6, 2, 29, 6, -1]],
  Joel: [[3, 1, 5, 2, 27], [4, 1, 21, 3, 0]],
  Micah: [[4, 14, 14, 5, -13], [5, 1, 14, 5, 1]],
  Haggai: [[2, 1, 23, 2, 1]],
  Zechariah: [[2, 1, 4, 1, 17], [2, 5, 17, 2, -4]],
  Malachi: [[3, 19, 24, 4, -18]],
  Wisdom: [[6, 1, 11, 6, 1]],
  "1 Maccabees": [[1, 10, 15, 1, 1], [1, 41, 53, 1, 2], [1, 54, 64, 1, 3]],
  Matthew: [[17, 15, 27, 17, -1]],
  Mark: [[4, 41, 41, 4, -1], [9, 1, 1, 8, 38], [9, 2, 50, 9, -1]],
  John: [[6, 52, 71, 6, 1]],
  Acts: [[7, 56, 60, 7, -1], [14, 7, 28, 14, -1]],
  "1 Thessalonians": [[4, 13, 18, 4, -1]],
  Psalm: [
    [11, 2, 7, 11, 1],
    [29, 11, 11, 29, -1],
    // Verse 1 is only a heading in the Douay–Rheims; the words follow in verse 2.
    [72, 1, 1, 72, 1], [100, 1, 1, 100, 1], [146, 1, 1, 146, 1],
    [150, 6, 6, 150, -1],
  ],
};

/** Verses the Douay–Rheims splits in two. */
const SPLITS: Record<string, number[]> = {
  "Isaiah 45:23": [23, 24],
  "John 6:51": [51, 52],
  "Psalm 4:9": [9, 10],
  "Psalm 11:1": [1, 2],
  "Psalm 43:5": [5, 6],
  "Psalm 126:6": [6, 7],
  "Psalm 136:26": [26, 27],
};

/**
 * Passages where the two texts part ways too much for a rule (mostly Sirach and
 * Tobit, which the Douay–Rheims translates from a longer Latin text). Keyed by the
 * Lectionary citation; the value is the same passage in Douay–Rheims numbering.
 */
const PASSAGES: Record<string, string> = {
  "Is 63:16b-17, 19b; 64:2-7": "Is 63:16-17; 64:1, 3-8",
  "Lk 9:43b-45": "Lk 9:44-45",
  "Acts 7:51-8:1a": "Acts 7:51-59",
  "Acts 8:1b-8": "Acts 8:1-8, 9*",
  "Ps 43:5": "Ps 43:6",
  "Ps 146:1": "Ps 146:2*",
  "Sir 2:1-11": "Sir 2:1-13",
  "Sir 3:2-6, 12-14": "Sir 3:3-7, 14-16",
  "Sir 4:11-19": "Sir 4:12-22",
  "Sir 5:1-8": "Sir 5:1-10",
  "Sir 17:1-15": "Sir 17:1-13",
  "Sir 17:20-24": "Sir 17:20-28",
  "Sir 35:1-12": "Sir 35:1-15",
  "Sir 36:1, 4-5a, 10-17": "Sir 36:1-2, 5-6, 13-19",
  "Sir 42:15-25": "Sir 42:15-26",
  "Sir 51:12cd-20": "Sir 51:17-28",
  "Tb 2:9-14": "Tb 2:10-23",
  "Tb 3:1-11a, 16-17a": "Tb 3:1-13, 24-25",
  "Tb 6:10-11; 7:1bcde, 9-17; 8:4-9a": "Tb 6:10-12; 7:1, 9-20; 8:4-10",
  "Jdt 13:18bcde, 19": "Jdt 13:23-25",
  "Jdt 15:9": "Jdt 15:10",
  "Est C:12, 14-16, 23-25": "Est 14:1, 3-5, 12-14",
};

/** The Douay–Rheims form of a citation that needs a rewrite, or null. */
export function douayPassage(cite: string): string | null {
  return PASSAGES[cite.replace(/—|–/g, "-").replace(/\s+/g, " ").trim()] ?? null;
}

/** Where a Lectionary verse stands in the Douay–Rheims (usually one verse, sometimes two). */
export function toDouay(book: string, { chapter, verse }: Ref): Ref[] {
  const split = SPLITS[`${book} ${chapter}:${verse}`];
  if (split) return split.map((v) => ({ chapter, verse: v }));
  for (const [c, from, to, dc, dv] of SHIFTS[book] ?? [])
    if (c === chapter && verse >= from && verse <= to) return [{ chapter: dc, verse: verse + dv }];
  return [{ chapter, verse }];
}
