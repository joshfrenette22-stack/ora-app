// Checks the covers of the locked phone and the car: each is drawn, is the right size, and
// every prayer the app reads aloud finds its own.
//   node --experimental-transform-types --no-warnings --import ./scripts/ts-hooks.mjs scripts/check-covers.mjs
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import sharp from "sharp";
import { COVERS, COVER_SIZE, coverOf } from "../src/lib/covers.ts";
import { BOOKS, cite } from "../src/lib/bibleBooks.ts";
import { BOOK_PLATE_SIZE, plateOf } from "../src/lib/plates.ts";
import { buildSteps, mysteriesOf, SET_KEYS } from "../src/lib/rosarySteps.ts";
import { DEVOTIONS, HOURS } from "../src/data/content.ts";

const wrong = [];
const is = (got, want, what) => { if (got !== want) wrong.push(`${what}: ${got}, not ${want}`); };
for (const key of Object.keys(COVERS)) {
  const file = `public/covers/${key}.jpg`;
  if (!existsSync(file)) { wrong.push(`${file} is not drawn`); continue; }
  const { width, height, format } = await sharp(file).metadata();
  is(`${format} ${width}x${height}`, `jpeg ${COVER_SIZE}x${COVER_SIZE}`, file);
}
for (const file of readdirSync("public/covers")) if (!(file.replace(/\.jpg$/, "") in COVERS)) wrong.push(`${file} belongs to nothing`);

for (const set of SET_KEYS) {
  for (const s of buildSteps(set)) {
    const key = coverOf("the Rosary", { label: `${s.heading ?? s.part} · ${s.title}` });
    is(COVERS[key]?.name, s.mystery < 0 ? "The Rosary" : mysteriesOf(set)[s.mystery].name, `${set}, ${s.title}`);
  }
}
// Each of the 73 books has its own engraving, transparent, and no two are the same picture.
const seen = new Map();
for (const b of BOOKS) {
  const file = `public${plateOf(b.plate).src}`;
  is(file, `public/plates/bible/${b.slug}.webp`, `The engraving of ${b.name}`);
  if (!existsSync(file)) { wrong.push(`${file} is missing`); continue; }
  const { width, height, hasAlpha } = await sharp(file).metadata();
  is(`${width}x${height} ${hasAlpha}`, `${BOOK_PLATE_SIZE}x${BOOK_PLATE_SIZE} true`, file);
  is(COVERS[`book-${b.slug}`].plate, b.plate, `The cover of ${b.name}`);
  for (const drawn of [file, `public/covers/book-${b.slug}.jpg`]) {
    const print = createHash("sha256").update(readFileSync(drawn)).digest("hex");
    if (seen.has(print)) wrong.push(`${drawn} is the same picture as ${seen.get(print)}`);
    seen.set(print, drawn);
  }
}
is(readdirSync("public/plates/bible").length, 73, "Engravings in public/plates/bible");
for (const b of BOOKS) is(COVERS[coverOf("The Bible", { label: cite(b, 1) })]?.name, b.label, b.name);
for (const h of HOURS) is(coverOf(h.name, { label: "Psalm" }), `hour-${h.name.toLowerCase().replace(/ /g, "-")}`, h.name);
for (const [key, d] of Object.entries(DEVOTIONS)) is(coverOf(d.title), key, d.title);
is(coverOf("the Divine Mercy Chaplet"), "mercy", "Divine Mercy");
is(coverOf("the Chaplet of the Holy Face"), "holyface", "The Holy Face");
is(coverOf("Prayers for Protection"), "protection", "Protection");
is(coverOf("The Practice of the Love of Jesus Christ: Chapter 1"), "audiobook", "Audiobook");
is(coverOf("The Readings", { group: "gospel" }), "gospel", "Gospel");
is(coverOf("The Readings", { group: "psalm-3" }), "psalm", "A psalm of the Vigil");
is(coverOf("My Playlist", { label: "The Memorare" }), "memorare", "Playlist, the Memorare");
is(coverOf("My Playlist", { label: "Our Father" }), "playlist", "Playlist, the Our Father");
is(coverOf("Our Father"), null, "A prayer with no cover");

console.log(wrong.length ? wrong.join("\n") : `Covers: ${Object.keys(COVERS).length} drawn, and every prayer finds its own.`);
process.exitCode = wrong.length ? 1 : 0;
