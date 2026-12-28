// Checks what Ora will and won't read aloud with a paid voice, and the daily
// ceiling on new audio. Nothing reaches the network and nothing is paid for.
// Run with: node scripts/check-narration.mjs   (Node 22.15+; no install needed)

import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import "./ts-hooks.mjs";

// The packages aren't needed here, so they don't have to be installed.
const STUBS = {
  "@supabase/supabase-js": "export const createClient = () => { throw new Error('no database here'); };",
  "@anthropic-ai/sdk": "export default class {}",
  romcal: `export default { calendarFor: async ({ year }) => [
    { moment: year + "-12-28", type: "FEAST", name: "The Holy Innocents, Martyrs", data: { meta: { titles: ["MARTYR"] } } },
    { moment: year + "-12-29", type: "FERIA", name: "Monday", data: {} },
  ] };`,
};
registerHooks({
  resolve: (specifier, context, next) => specifier in STUBS
    ? { url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`, shortCircuit: true }
    : next(specifier, context),
});
globalThis.fetch = (url) => { throw new Error(`unexpected request: ${url}`); };
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const { fixedTexts, isOraText } = await import("../src/lib/oraText.ts");
const { getDailyReadings } = await import("../src/lib/usccb.ts");
const { massDay } = await import("../src/lib/massReadings.ts");
const { readingSpeech, PREVIEW_TEXT } = await import("../src/lib/narration.ts");
const { buildSteps } = await import("../src/lib/rosarySteps.ts");
const { PRAYER_CATALOG } = await import("../src/data/prayers.ts");
const { isTodaySomewhere } = await import("../src/lib/liturgical.ts");
const { clipCostUsd, dailyBudgetUsd, reserveAudio } = await import("../src/lib/audioBudget.ts");
const { claim } = await import("../src/lib/serverNotes.ts");

const NOW = new Date("2026-12-28T03:00:00Z");
const utc = (iso) => new Date(`${iso}T00:00:00Z`);
const speeches = (r) => r.parts
  ? r.parts.map((p) => readingSpeech(p.section, p.reading))
  : ["first", "psalm", "second", "gospel"].filter((k) => r[k]).map((k) => readingSpeech(k, r[k]));

// ── Ora's own words ──
assert.ok(await isOraText(PREVIEW_TEXT));
for (const p of PRAYER_CATALOG) assert.ok(await isOraText(p.text.trim()), p.id);
for (const s of buildSteps("Sorrowful")) assert.ok(await isOraText(s.speech), s.title);

// Every Mass of every stored day is read aloud on that day, morning or evening.
let passages = 0;
for (let d = utc("2026-11-29"); d <= utc("2027-12-31"); d.setUTCDate(d.getUTCDate() + 1)) {
  const iso = d.toISOString().slice(0, 10);
  for (const { key } of massDay(iso).masses)
    for (const text of speeches(await getDailyReadings(new Date(d), key))) {
      passages++;
      assert.ok(await isOraText(text, new Date(+d + 5 * 3_600_000)), `${iso} ${key ?? ""}`);
    }
}

// A saint nobody has written about yet still has a line to read.
const innocents = "The Holy Innocents, Martyrs. The Church keeps this feast today, at Mass and in the Liturgy of the Hours.";
assert.ok(await isOraText(innocents, NOW));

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

// ── One writer per job, and a daily ceiling that a crowd can't slip past ──
assert.deepEqual((await Promise.all([1, 2, 3].map(() => claim("once/test.json")))).filter(Boolean).length, 1);
assert.equal(dailyBudgetUsd(), 5);
assert.equal(clipCostUsd(1_000_000, "en-US-Neural2-D"), 16);
assert.equal(clipCostUsd(1_000_000, "nobody"), 160);
process.env.TTS_DAILY_BUDGET_USD = "1";
const got = (await Promise.all(Array.from({ length: 40 }, () => reserveAudio(1000, "en-US-Studio-Q", NOW)))).filter(Boolean).length;
assert.equal(got, 6, "clips at $0.16 on a $1 day"); // 6 × $0.16 = $0.96
assert.equal(await reserveAudio(10, "en-US-Neural2-D", new Date(+NOW + 86_400_000)), true, "a new day starts fresh");

const fixed = [...fixedTexts()].reduce((n, t) => n + t.length, 0);
console.log(`OK: ${fixedTexts().size} fixed passages (${fixed.toLocaleString("en-US")} characters) and ${passages} Mass readings are read; strangers' text isn't. ${got} of 40 rushed clips fit a $1 day.`);
