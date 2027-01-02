// Checks what Ora will and won't read aloud with a paid voice, and the daily
// ceiling on new audio. Nothing reaches the network and nothing is paid for.
// Run with: node scripts/check-narration.mjs   (Node 22.15+; no install needed)

import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import "./ts-hooks.mjs";

// The packages aren't needed here, so they don't have to be installed.
const STUBS = {
  "@supabase/supabase-js": "export const createClient = () => { throw new Error('no database here'); };",
};
registerHooks({
  resolve: (specifier, context, next) => specifier in STUBS
    ? { url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`, shortCircuit: true }
    : next(specifier, context),
});
globalThis.fetch = (url) => { throw new Error(`unexpected request: ${url}`); };
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const { fixedTexts, isOraText } = await import("../src/lib/oraText.ts");
const { getDailyReadings } = await import("../src/lib/dailyReadings.ts");
const { massDay } = await import("../src/lib/massReadings.ts");
const { hourPartSpeech, readingPieces, readingSpeech, saintSpeeches, PREVIEW_TEXT } = await import("../src/lib/narration.ts");
const { buildSteps } = await import("../src/lib/rosarySteps.ts");
const { saintOfDay } = await import("../src/lib/saintOfDay.ts");
const { hoursOfDay } = await import("../src/lib/hours.ts");
const { DIVINE_MERCY_STEPS } = await import("../src/data/divineMercy.ts");
const { DEVOTIONS } = await import("../src/data/content.ts");
const { PRAYER_CATALOG } = await import("../src/data/prayers.ts");
const { isTodaySomewhere } = await import("../src/lib/liturgical.ts");
const { clipCostUsd, dailyBudgetUsd, releaseAudio, reserveAudio } = await import("../src/lib/audioBudget.ts");

const { asSpoken } = await import("../src/lib/spoken.ts");
const { countWords } = await import("../src/lib/words.ts");
const { audioCacheKey } = await import("../src/lib/audioCache.ts");

// ── What the voice is given ──
for (const [page, voice] of [
  ["Fold o’er your hearts", "Fold over your hearts"], ["O’ershadowed, she o’ercame", "Overshadowed, she overcame"],
  ["shew forth; he Sheweth, shewed, shewn, foreshewed", "show forth; he Showeth, showed, shown, foreshowed"],
  ["Cleans’d and work'd", "Cleansed and worked"], ["’Twas night. ’tis day", "'Twas night. 'tis day"],
]) assert.equal(asSpoken(page), voice);
// Everything else is left as it is, and so is the audio already made for it.
for (const same of ["I’d go; he'd stay; they’d", "the Apostles’ faith, God’s love, don’t, we’ll", "a shrewd, cashew, eschewed crew", "clothed over all", "‘twenty’ and ‘this’"])
  assert.equal(asSpoken(same), same);
assert.equal(audioCacheKey({ text: "Hail Mary" }), "f8a92c8a5251f35fcefb5479eaf38a910c10ffc85b5a86e58f3d8d766b0ed7d2", "saved audio keeps its name");
/** The word being said is marked on the page by its place, so no word may be added or lost. */
const sameCount = (text) => assert.equal(countWords(asSpoken(text)), countWords(text), text.slice(0, 80));
for (const text of fixedTexts()) sameCount(text);

const NOW = new Date("2026-12-28T03:00:00Z");
const utc = (iso) => new Date(`${iso}T00:00:00Z`);
const speeches = (r) => r.parts
  ? r.parts.flatMap((p) => said(p.section, p.reading))
  : ["first", "psalm", "second", "gospel"].filter((k) => r[k]).flatMap((k) => said(k, r[k]));
/** The pieces the page asks for now, and the single piece older copies of the app ask for. */
const said = (section, reading) => {
  const pieces = readingPieces(section, reading).map((p) => p.text);
  // Nothing printed on the page may go unsaid.
  const all = ` ${pieces.join(" ")} `;
  for (const line of [reading.title, reading.greeting?.say, reading.greeting?.reply, reading.intro, reading.introReply, reading.refrain, reading.body, reading.acclamation?.say, reading.acclamation?.reply])
    if (line) assert.ok(all.includes(line), `${reading.cite}: "${line.slice(0, 50)}" is printed and never said`);
  for (const text of pieces) assert.ok(text.length < 3300, `${reading.cite}: a piece of ${text.length} letters is too long to follow`);
  return [readingSpeech(section, reading), ...pieces];
};

// ── Ora's own words ──
assert.ok(await isOraText(PREVIEW_TEXT));
for (const p of PRAYER_CATALOG) assert.ok(await isOraText(p.text.trim()), p.id);
for (const s of [...buildSteps("Sorrowful"), ...DIVINE_MERCY_STEPS]) assert.ok(await isOraText(s.speech), s.title);
assert.equal(DIVINE_MERCY_STEPS.length, 4 + 5 * 11 + 3 + 1, "the whole chaplet");
const hails = (d) => d.blocks.filter((b) => b.text?.startsWith("Hail Mary")).length;
assert.equal(hails(DEVOTIONS.angelus), 3, "the Angelus has three Hail Marys");

// Every Mass of every stored day is read aloud on that day, morning or evening.
let passages = 0;
for (let d = utc("2026-11-29"); d <= utc("2027-12-31"); d.setUTCDate(d.getUTCDate() + 1)) {
  const iso = d.toISOString().slice(0, 10);
  for (const { key } of massDay(iso).masses)
    for (const text of speeches(await getDailyReadings(new Date(d), key))) {
      passages++;
      sameCount(text);
      assert.ok(await isOraText(text, new Date(+d + 5 * 3_600_000)), `${iso} ${key ?? ""}`);
    }
}

// Every line of every day's page can be read aloud on that day.
let lives = 0;
for (let d = utc("2026-11-29"); d <= utc("2027-12-31"); d.setUTCDate(d.getUTCDate() + 1))
  for (const { text } of saintSpeeches(await saintOfDay(new Date(d)))) {
    lives++;
    assert.ok(await isOraText(text, new Date(+d + 5 * 3_600_000)), `${d.toISOString().slice(0, 10)}: ${text.slice(0, 60)}`);
  }
const [{ text: innocents }] = saintSpeeches(await saintOfDay(utc("2026-12-28")));

// Every part of every hour can be read aloud on its day, and when looking a few days ahead.
let hourParts = 0;
for (let d = utc("2026-11-29"); d <= utc("2027-12-31"); d.setUTCDate(d.getUTCDate() + 1))
  for (const h of await hoursOfDay(new Date(d)))
    for (const p of [...(h.invitatory ?? []), ...h.parts]) {
      hourParts++;
      assert.ok(await isOraText(hourPartSpeech(p).trim(), new Date(+d - 2 * 86_400_000)), `${h.date} ${h.hour} ${p.label}`);
    }

// ── Anyone else's ──
const hail = PRAYER_CATALOG.find((p) => /^Hail Mary/.test(p.text)).text;
for (const text of ["Buy cheap watches", "a".repeat(15000), `${hail} `.repeat(2).trim(), `${hail} 1`, hail.toUpperCase(), hail.replace(" ", "  "), hail.slice(0, 40)])
  assert.equal(await isOraText(text, NOW), false, text.slice(0, 40));
const [june] = speeches(await getDailyReadings(utc("2027-06-15")));
assert.equal(await isOraText(june, NOW), false, "readings months away");
assert.equal(await isOraText(innocents, utc("2027-03-01")), false, "a saint from another season");

// ── Only today may cost money ──
assert.deepEqual(["2026-12-26", "2026-12-27", "2026-12-28", "2026-12-29", "2026-12-30", "1999-01-01"].map((d) => isTodaySomewhere(utc(d), NOW)),
  [false, true, true, true, false, false]);

// ── A daily ceiling that a crowd can't slip past ──
assert.equal(dailyBudgetUsd(), 10);
assert.equal(clipCostUsd(1_000_000, "en-US-Neural2-D"), 16);
assert.equal(clipCostUsd(1_000_000, "nobody"), 160);
process.env.TTS_DAILY_BUDGET_USD = "1";
const got = (await Promise.all(Array.from({ length: 40 }, () => reserveAudio(1000, "en-US-Studio-Q", NOW)))).filter(Boolean).length;
assert.equal(got, 6, "clips at $0.16 on a $1 day"); // 6 × $0.16 = $0.96
const line = await reserveAudio(1000, "en-US-Studio-Q", new Date(+NOW + 86_400_000));
assert.ok(line, "a new day starts fresh");
await releaseAudio(line);
const again = await Promise.all(Array.from({ length: 7 }, () => reserveAudio(1000, "en-US-Studio-Q", new Date(+NOW + 86_400_000))));
assert.equal(again.filter(Boolean).length, 6, "a clip that couldn't be made is taken off the tab");

const fixed = [...fixedTexts()].reduce((n, t) => n + t.length, 0);
console.log(`OK: ${fixedTexts().size} fixed passages (${fixed.toLocaleString("en-US")} characters) ${passages} Mass readings ${lives} lines about the day and ${hourParts.toLocaleString("en-US")} parts of the Hours are read; strangers' text isn't. ${got} of 40 rushed clips fit a $1 day.`);
