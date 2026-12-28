// Checks src/data/lectionary.json: no day missing, every reference opens real text,
// and the days that are easy to get wrong come out right.
// Run with: node scripts/check-lectionary.mjs   (Node 22.15+; no install needed)

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import "./ts-hooks.mjs";

const { getDailyReadings } = await import("../src/lib/usccb.ts");
const { renderPassage } = await import("../src/lib/dra.ts");
const { storedReadings } = await import("../src/lib/massReadings.ts");

const days = JSON.parse(readFileSync(new URL("../src/data/lectionary.json", import.meta.url), "utf8"));
const FIRST = "2026-11-29";
const LAST = "2027-12-31";

// These checks are about the stored readings, so nothing may reach the network.
process.env.ESV_API_KEY = "unused"; // stored days must not call the ESV either
globalThis.fetch = (url) => { throw new Error(`unexpected request: ${url}`); };

const utc = (iso) => new Date(`${iso}T00:00:00Z`);
let dayCount = 0;
let massCount = 0;
let passages = 0;
const problems = [];

for (let d = utc(FIRST); d <= utc(LAST); d.setUTCDate(d.getUTCDate() + 1)) {
  const iso = d.toISOString().slice(0, 10);
  const day = days[iso];
  dayCount++;
  if (!day) { problems.push(`${iso}: missing`); continue; }
  // Sundays and solemnities have a second reading; Easter week is a solemnity without one.
  const easterWeek = iso >= "2027-03-29" && iso <= "2027-04-03";
  const twoReadings = (d.getUTCDay() === 0 || day.rank === "solemnity") && !easterWeek;
  if (day.masses.length > 1 && new Set(day.masses.map((m) => m.key)).size !== day.masses.length)
    problems.push(`${iso}: two Masses share a key`);

  for (const mass of day.masses) {
    massCount++;
    const where = `${iso}${mass.key ? ` (${mass.key})` : ""}`;
    const r = await getDailyReadings(new Date(d), mass.key);
    if (r.representative) problems.push(`${where}: shows a sample reading`);
    if (r.mass !== (day.masses.length > 1 ? mass.key : undefined)) problems.push(`${where}: opened ${r.mass}`);
    if (!/^Douay/.test(r.source)) problems.push(`${where}: source is ${r.source}`);
    if (twoReadings && !r.second) problems.push(`${where}: no second reading`);
    const all = r.parts ? r.parts.map((p) => [p.section, p.reading]) : ["first", "psalm", "second", "gospel"].filter((k) => r[k]).map((k) => [k, r[k]]);
    for (const [section, reading] of all) {
      passages++;
      if (!reading.body || /dummy verses|undefined/.test(reading.body)) problems.push(`${where}: ${reading.cite} is empty`);
      if (section !== "psalm" && !reading.intro) problems.push(`${where}: ${reading.cite} has no introduction`);
      if ("refrainCite" in reading) problems.push(`${where}: refrainCite leaked`);
    }
    for (const s of [mass, ...(mass.sequence ?? [])])
      if (s.refrain && !renderPassage(s.refrain)) problems.push(`${where}: refrain ${s.refrain} is empty`);
    if (!/^(Mt|Mk|Lk|Jn) /.test(mass.gospel)) problems.push(`${where}: Gospel is ${mass.gospel}`);
  }
}
if (Object.keys(days).length !== dayCount) problems.push(`file has ${Object.keys(days).length} days, expected ${dayCount}`);
assert.deepEqual(problems, []);

// The feasts that move, and the days with several Masses.
const cites = (iso, key) => { const r = storedReadings(iso, key); return [r.first.cite, r.psalm.cite, r.second?.cite, r.gospel.cite]; };
assert.equal(days["2027-02-10"].color, "violet"); // Ash Wednesday
assert.equal(cites("2027-02-10")[3], "Mt 6:1-6, 16-18");
assert.equal(days["2027-01-03"].name, "The Epiphany of the Lord");
assert.equal(cites("2027-03-28")[3], "Jn 20:1-9"); // Easter Day
assert.equal(storedReadings("2027-03-27").parts.length, 17); // Easter Vigil
assert.equal(days["2027-05-09"].name, "The Ascension of the Lord");
assert.equal(days["2027-05-06"].rank, "feria"); // most US dioceses move it to Sunday
assert.equal(cites("2027-05-06", "ascension")[3], "Mk 16:15-20");
assert.equal(days["2027-05-16"].color, "red"); // Pentecost
assert.deepEqual(storedReadings("2026-12-25").masses.map((m) => m.key), ["vigil", "night", "dawn", "day"]);
assert.equal(storedReadings("2026-12-25").mass, "day");
assert.equal(storedReadings("2027-07-04", "vigil").masses, undefined); // no vigil Mass: the Sunday's own
assert.equal(storedReadings("2028-01-01"), null);

// Douay–Rheims numbering: each citation must open the words the Lectionary means.
const opens = (cite, start) => assert.ok(renderPassage(cite)?.text.startsWith(start), `${cite} opens "${renderPassage(cite)?.text.slice(0, 60)}"`);
opens("Is 9:1-6", "The people that walked in darkness");
opens("Mi 5:1-4a", "AND THOU, BETHLEHEM");
opens("Mk 9:2-10", "And after six days Jesus taketh");
opens("Jn 6:60-69", "Many therefore of his disciples");
opens("Mal 3:19-20a", "For behold the day shall come kindled");
opens("Jl 3:1-5", "And it shall come to pass after this");
opens("Zec 2:14-17", "Sing praise, and rejoice, O daughter of Sion");
opens("Ps 23:1", "The Lord ruleth me");
opens("Ps 122:1-2", "I rejoiced at the things that were said to me");
opens("Ps 130:1-2", "Out of the depths");
opens("Ps 147:12-13", "Praise the Lord, O Jerusalem");
opens("Ps 150:1b-2", "Praise ye the Lord in his holy places");
opens("Bar 3:9-15, 32-4:4", "Hear, O Israel, the commandments of life");

console.log(`OK: ${dayCount} days (${FIRST} to ${LAST}), ${massCount} sets of readings, ${passages} passages, all with text.`);
