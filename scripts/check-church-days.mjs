// Checks the Church year against the U.S. bishops' calendar stored in
// src/data/lectionary.json, and that no day's Saints page is empty.
// Run with: node scripts/check-church-days.mjs   (Node 22.15+; no install needed)

import assert from "node:assert/strict";
import "./ts-hooks.mjs";

const { massDay } = await import("../src/lib/massReadings.ts");
const { churchYearDay, dayRules, easter, reginaCaeliDay } = await import("../src/lib/churchYear.ts");
const { churchDay, monthDays, upcomingDays } = await import("../src/lib/calendar.ts");
const { saintOfDay } = await import("../src/lib/saintOfDay.ts");
const { saintEntry } = await import("../src/lib/saintLives.ts");
const { default: LIVES } = await import("../src/data/saintLives.json");

const utc = (iso) => new Date(`${iso}T00:00:00Z`);
const iso = (d) => new Date(d).toISOString().slice(0, 10);

// ── Easter, by the published dates ──
assert.deepEqual([2024, 2025, 2026, 2027, 2028, 2038].map((y) => iso(easter(y))),
  ["2024-03-31", "2025-04-20", "2026-04-05", "2027-03-28", "2028-04-16", "2038-04-25"]);

// ── Every stored day ──
let days = 0, lives = 0;
for (let d = utc("2026-11-29"); d <= utc("2027-12-31"); d.setUTCDate(d.getUTCDate() + 1)) {
  const key = iso(d);
  const official = massDay(key);
  const year = churchYearDay(d);
  // The season worked out from Easter agrees with the bishops' own name and color.
  if (official.rank === "sunday") assert.ok(official.name.startsWith(year.dayName), `${key}: ${official.name} / ${year.dayName}`);
  if ((official.rank === "sunday" || official.rank === "feria") && !/Unborn/.test(official.name ?? "")) assert.equal(year.color, official.color, key);

  const day = await saintOfDay(new Date(d));
  assert.equal(day.color, official.color, key);
  assert.ok(day.name && day.note && day.gospel, `${key} has something to show`);
  assert.ok(!/undefined|Feria/.test(JSON.stringify(day)), key);
  const named = official.rank !== "sunday" && official.name && !/Octave of Easter/.test(official.name);
  const expected = named ? [official.name] : official.optional ?? [];
  for (const name of expected) assert.ok(saintEntry(name), `no life written for ${name} (${key})`);
  assert.equal(day.entries.length, expected.length, key);
  days++;
  lives += day.entries.length;
}

// ── The biggest days, by name ──
const names = {
  "2026-12-25": "Christmas Day", "2026-12-28": "The Holy Innocents", "2027-02-10": "Ash Wednesday",
  "2027-02-22": "The Chair of Saint Peter the Apostle", "2027-03-21": "Palm Sunday", "2027-03-25": "Holy Thursday",
  "2027-03-26": "Good Friday", "2027-03-27": "Holy Saturday", "2027-03-28": "Easter Sunday", "2027-04-04": "Divine Mercy Sunday",
  "2027-04-05": "The Annunciation of the Lord", "2027-05-09": "The Ascension of the Lord", "2027-05-16": "Pentecost Sunday",
  "2027-06-20": "Twelfth Sunday in Ordinary Time", "2027-11-21": "Christ the King", "2027-12-26": "The Holy Family of Jesus, Mary and Joseph",
};
for (const [d, name] of Object.entries(names)) assert.equal((await churchDay(utc(d))).name, name);

// ── Fasting, meat and obligation in 2027 (USCCB calendar and norms) ──
const rules = async (d) => dayRules(utc(d), (await churchDay(utc(d))).rank).join(" ");
const all = {};
for (let d = utc("2027-01-01"); d <= utc("2027-12-31"); d.setUTCDate(d.getUTCDate() + 1)) all[iso(d)] = await rules(iso(d));
const where = (re) => Object.keys(all).filter((d) => re.test(all[d]));
assert.deepEqual(where(/^Fast|\. Fast|today\. Fast/), ["2027-02-10", "2027-03-26"]);
assert.deepEqual(where(/^No meat/), ["2027-02-12", "2027-02-19", "2027-02-26", "2027-03-05", "2027-03-12"]);
assert.deepEqual(where(/meat is allowed/), ["2027-03-19"]); // Saint Joseph, a solemnity
assert.deepEqual(where(/^Holy day of obligation/), ["2027-01-01", "2027-12-08", "2027-12-25"]);
assert.deepEqual(where(/Not a day of obligation/), ["2027-11-01"]);
assert.deepEqual(where(/Ascension/), ["2027-05-06"]);
assert.equal(where(/Sunday: Mass/).length, 52);
assert.deepEqual(["2027-03-27", "2027-03-28", "2027-05-16", "2027-05-17"].map((d) => reginaCaeliDay(utc(d))), [false, true, true, false]);

// ── Lives ──
for (const [name, l] of Object.entries(LIVES)) {
  const words = l.life.split(/\s+/).length;
  assert.ok(words >= 50 && words <= 100, `${name}: ${words} words`);
  assert.ok(l.sources.length && l.sources.every((s) => s.title && s.url.startsWith("https://")), `${name}: source`);
  assert.ok(!/[—;"']/.test([l.short, l.line, l.life, l.patron, l.pray].join(" ")), `${name}: punctuation`);
  if (l.verse) assert.match(saintEntry(name).verse?.text ?? "", /[.?!]$/, `${name}: ${l.verse}`);
}

assert.equal((await monthDays(2027, 3)).length, 31);
assert.deepEqual((await upcomingDays(utc("2027-02-01"), 3)).map((d) => d.name), ["The Presentation of the Lord", "Ash Wednesday", "The Chair of Saint Peter the Apostle"]);

// ── Reminders: what 2027 asks, and lines short enough for any calendar ──
const { calendarFile } = await import("../src/lib/reminders.ts");
const year = await Promise.all(Array.from({ length: 365 }, (_, i) => churchDay(new Date(+utc("2027-01-01") + i * 86_400_000))));
const file = calendarFile({ times: { angelus: "12:00" }, days: year, from: "2027-01-01", site: "https://ora.test" });
assert.deepEqual([...file.matchAll(/DTSTART;VALUE=DATE:2027(\d{4})/g)].map((m) => m[1]),
  ["0101", "0210", "0212", "0219", "0226", "0305", "0312", "0326", "1208", "1225"]);
assert.match(file, /DTSTART:20270101T120000\r\n/);
assert.ok(file.split("\r\n").every((line) => Buffer.byteLength(line) <= 75));

console.log(`OK: ${days} days named and colored as in the bishops' calendar, ${Object.keys(LIVES).length} lives, none missing.`);
