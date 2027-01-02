// Checks the music under the voice: every prayer, day and book has the mood it was promised
// (design board "Matched music"), and every mood has its sound.
//   node --experimental-transform-types --import ./scripts/ts-hooks.mjs scripts/check-music.mjs
import assert from "node:assert/strict";
import { existsSync, readdirSync, statSync } from "node:fs";

const { MOODS, MOOD_OF_MYSTERIES, moodOfMass, moodOfHour, moodOfBook, moodOfPrayer } = await import("../src/lib/moods.ts");
const { BOOKS } = await import("../src/lib/bibleBooks.ts");

const files = readdirSync("public/music").sort();
assert.deepEqual(files, MOODS.map((m) => `${m.key}.mp3`).sort(), "one sound for each mood, and no other");
for (const f of files) assert.ok(statSync(`public/music/${f}`).size < 2_000_000, `${f} is too large for a phone`);

const mass = (iso, rank) => moodOfMass(iso, rank);
assert.equal(mass("2027-01-12", "feria"), "hopeful", "a weekday");
assert.equal(mass("2027-01-17", "sunday"), "majestic", "a Sunday");
assert.equal(mass("2027-08-06", "feast"), "majestic", "the Transfiguration");
assert.equal(mass("2026-12-25", "solemnity"), "majestic", "Christmas");
assert.equal(mass("2027-02-10", "feria"), "solemn", "Ash Wednesday");
assert.equal(mass("2027-03-26", "feria"), "solemn", "Good Friday");
assert.equal(mass("2027-03-28", "solemnity"), "majestic", "Easter");
const hour = (h, iso = "2027-01-12") => moodOfHour(h, iso);
assert.equal(hour("morning"), "hopeful");
assert.equal(hour("evening"), "majestic");
assert.equal(hour("night"), "peaceful");
assert.equal(hour("night", "2027-02-16"), "peaceful", "Night Prayer in Lent");
assert.equal(hour("morning", "2027-02-16"), "solemn", "Morning Prayer in Lent");
assert.equal(hour("night", "2027-03-26"), "solemn", "Good Friday night");
assert.deepEqual(MOOD_OF_MYSTERIES, { Joyful: "hopeful", Luminous: "peaceful", Sorrowful: "solemn", Glorious: "majestic" });
const book = (name) => moodOfBook(BOOKS.find((b) => b.name === name)?.group ?? assert.fail(`no book called ${name}`));
for (const [name, mood] of Object.entries({ Matthew: "majestic", John: "majestic", Romans: "hopeful", James: "hopeful", Isaiah: "solemn", Jonah: "solemn", Psalm: "peaceful", Acts: "peaceful", Genesis: "peaceful" })) assert.equal(book(name), mood, name);
for (const [title, mood] of Object.entries({ "Act of Contrition": "contrite", "the Divine Mercy Chaplet": "contrite", "the Holy Face Chaplet": "solemn", "Prayers for Protection": "solemn", "Our Father": "peaceful", "Prayer to Guardian Angel": "peaceful" })) assert.equal(moodOfPrayer(title), mood, title);
assert.ok(existsSync("src/components/player/Music.tsx"));
console.log(`OK: ${MOODS.length} moods, ${BOOKS.length} books, and the days, hours, mysteries and prayers`);

// The iPhone app hands a page its own sound files with no status at all, which reads as
// 0 and not ok. The music must play from such an answer all the same.
const played = [];
globalThis.window = new EventTarget();
globalThis.localStorage = { getItem: () => null, setItem() {} };
globalThis.Audio = class { paused = true; src = ""; currentTime = 0; get volume() { return 1; } set volume(_) {} async play() { this.paused = false; played.push(this.src); } pause() { this.paused = true; } };
globalThis.OfflineAudioContext = class { async decodeAudioData(b) { assert.ok(b.byteLength); return { getChannelData: () => new Float32Array(2400) }; } };
const { music } = await import("../src/lib/music.ts");
const answer = (status) => { globalThis.fetch = async () => ({ ok: status === 200, status, arrayBuffer: async () => new ArrayBuffer(8) }); };
const turn = () => new Promise((done) => setTimeout(done, 20));
for (const [status, mood, plays] of [[0, "solemn", 1], [404, "hopeful", 0], [200, "peaceful", 1]]) {
  played.length = 0;
  answer(status);
  music({ mood, loud: "quiet", go: true });
  await turn();
  assert.equal(played.length, plays, `music from an answer of ${status}`);
  music(null);
  await turn();
}
console.log("OK: the music plays from the iPhone app's own files");
