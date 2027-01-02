// Holds what the car's Swift code reads and lists (ios/App/App/CarBook.swift) against the
// website's own code: every prayer, every chapter of the Bible, and some days' readings and
// hours. Needs a Swift compiler (Xcode, or Swift for Linux) and no iPhone. About 20 seconds.
//   node --experimental-transform-types --no-warnings --import ./scripts/ts-hooks.mjs mobile/scripts/test-car.mjs [swiftc] [--lists]

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DEVOTIONS } from '../../src/data/content.ts';
import { DIVINE_MERCY_STEPS } from '../../src/data/divineMercy.ts';
import { HOLY_FACE_STEPS } from '../../src/data/holyFace.ts';
import { PRAYER_CATALOG } from '../../src/data/prayers.ts';
import { PRACTICE_LOVE, chapterSegments } from '../../src/data/practiceLove.ts';
import { PROTECTION, protBlockSpeech } from '../../src/data/protection.ts';
import { BOOKS } from '../../src/lib/bibleBooks.ts';
import { chapterPieces } from '../../src/lib/bibleText.ts';
import { COVERS } from '../../src/lib/covers.ts';
import { bookVerses } from '../../src/lib/dra.ts';
import { getDailyReadings } from '../../src/lib/dailyReadings.ts';
import { hourOfDay } from '../../src/lib/hours.ts';
import { churchDay } from '../../src/lib/calendar.ts';
import { HOUR_KEYS } from '../../src/lib/hoursTypes.ts';
import { moodOfHour, moodOfMass } from '../../src/lib/moods.ts';
import { PARA_REST, PART_REST, hourPartSpeech, readingPieces } from '../../src/lib/narration.ts';
import { SET_KEYS, buildSteps } from '../../src/lib/rosarySteps.ts';
import { asSpoken } from '../../src/lib/spoken.ts';

const swiftc = process.argv[2]?.startsWith('--') ? 'swiftc' : process.argv[2] ?? 'swiftc', here = import.meta.dirname;
const work = mkdtempSync(path.join(tmpdir(), 'car-')), said = {};
try {
  const line = (text, rest) => {
    const form = new URLSearchParams({ text, rate: '1', voice: 'en-US-Studio-Q' });
    if (asSpoken(text) !== text) form.set('said', '2');
    return [`https://ora-app-theta.vercel.app/api/tts?${form}`, rest];
  };
  const keep = (id, texts, rest = 0.5) => { said[id] = texts.map((text) => line(text, rest)); };

  for (const set of SET_KEYS) {
    keep(`rosary/${set}`, buildSteps(set).map((s) => s.speech));
    for (let i = 0; i < 5; i++) keep(`rosary/${set}/${i}`, buildSteps(set, i).map((s) => s.speech));
  }
  keep('mercy', DIVINE_MERCY_STEPS.map((s) => s.speech));
  keep('holyface', HOLY_FACE_STEPS.map((s) => s.speech));
  for (const [key, d] of Object.entries(DEVOTIONS)) keep(key, d.blocks.filter((b) => b.type !== 'rule').map((b) => b.text));
  keep('protection', PROTECTION.map(protBlockSpeech).filter(Boolean), PARA_REST);
  for (const c of PRACTICE_LOVE.chapters) keep(`audiobook/${c.id}`, chapterSegments(PRACTICE_LOVE, c).map((s) => s.text), PARA_REST);
  keep('playlist', [...PRAYER_CATALOG].sort((a, b) => (a.id < b.id ? -1 : 1)).map((p) => p.text));
  mkdirSync(work + '/bible');
  for (const b of BOOKS) {
    const chapters = bookVerses(b.name);
    writeFileSync(`${work}/bible/${b.slug}.json`, JSON.stringify(chapters));
    chapters.forEach((verses, i) => { said[`bible/${b.slug}/${i + 1}`] = chapterPieces(b, i + 1, verses).map((p) => line(p.text, p.rest)); });
  }

  const masses = {}, hours = {}, noon = (iso) => new Date(iso + 'T12:00:00Z');
  const mass = async (id, iso, which) => {
    const day = JSON.parse(JSON.stringify({ ...await getDailyReadings(noon(iso), which), liturgical: await churchDay(noon(iso)) }));
    masses[id] = day;
    const steps = day.parts ?? ['first', 'psalm', 'second', 'gospel'].filter((s) => day[s]).map((section) => ({ section, reading: day[section] }));
    said[id] = steps.flatMap((s) => readingPieces(s.section, s.reading).map((p) => line(p.text, p.rest)));
  };
  for (const iso of ['2027-01-02', '2027-01-03', '2027-02-10', '2027-03-26', '2027-03-27', '2027-03-28', '2027-05-16', '2027-06-29', '2027-12-25']) await mass(`mass/${iso}`, iso);
  await mass('mass/2027-01-03/vigil', '2027-01-03', 'vigil');
  for (const iso of ['2027-01-02', '2027-03-26', '2027-04-04', '2027-11-02']) for (const key of Object.values(HOUR_KEYS)) {
    const day = JSON.parse(JSON.stringify(await hourOfDay(noon(iso), key)));
    hours[`hour/${iso}/${key}`] = day;
    const speak = (parts) => parts.map((p) => line(hourPartSpeech(p), PART_REST));
    said[`hour/${iso}/${key}`] = speak(day.parts);
    if (day.invitatory) said[`hour/${iso}/${key}/invitatory`] = speak([...day.invitatory, ...day.parts.slice(1)]);
  }
  writeFileSync(work + '/masses.json', JSON.stringify(masses));
  writeFileSync(work + '/hours.json', JSON.stringify(hours));

  execFileSync(process.execPath, [...process.execArgv, `${here}/car.mjs`, work], { stdio: 'inherit' });
  execFileSync(swiftc, ['-swift-version', '5', '-parse-as-library', '-O', `${here}/../ios/App/App/CarBook.swift`, `${here}/car-test.swift`, '-o', work + '/test'], { stdio: 'inherit' });
  const got = JSON.parse(execFileSync(work + '/test', [work, work + '/bible'], { maxBuffer: 1 << 28 }));

  if (process.argv.includes('--lists')) for (const [name, rows] of Object.entries(got.lists).sort()) console.log(`\n## ${name}\n${rows.join('\n')}`);
  if (process.argv.includes('--parts')) for (const id of Object.keys(got.parts).filter((i) => !i.startsWith('bible/')).sort()) console.log(`\n## ${id}\n${got.parts[id].join('\n')}`);
  for (const [id, lines] of Object.entries(said)) {
    assert.ok(got.said[id], `the car has ${id}`);
    assert.deepEqual(got.said[id].map(([url, rest]) => [url, Number(rest)]), lines, `the car reads ${id} as the page does`);
  }
  assert.deepEqual(Object.keys(got.said).filter((id) => !said[id]), [], 'nothing the page does not have');
  for (const [id, rows] of Object.entries(got.parts)) for (const row of rows.slice(1)) assert.ok(COVERS[row.match(/\[(.*)\]/)[1]], `${id}: a cover for ${row}`);
  // Every picture named on a row is there, and every book of the Bible has its own beside its name.
  const pictured = Object.values(got.lists).flat().map((row) => row.split(' | ')).filter((row) => row.length === 4);
  for (const [name, , picture] of pictured) if (picture) assert.ok(existsSync(`${work}/rows/${picture}.jpg`), `a picture for ${name}`);
  for (const b of BOOKS) assert.ok(pictured.some(([name, , picture]) => name === b.label && picture === `bible-${b.slug}`), `the picture of ${b.label}`);
  assert.equal(pictured.find(([, detail]) => detail === 'John · Chapter 3')?.[2], 'bible-john', 'the book left last');
  assert.deepEqual(got.wrong, [], 'what is remembered');
  for (const row of got.moods) {
    const [iso, what, ...moods] = row.split(' ');
    assert.deepEqual(moods, what === 'mass' ? [moodOfMass(iso, 'Feast'), moodOfMass(iso, 'Memorial')] : [moodOfHour(what, iso)], `the music of ${row}`);
  }
  assert.ok(Number(got.lists.longest[0]) <= 12, 'no list is longer than twelve rows');
  console.log(`The car: ${Object.keys(said).length} prayers read as the pages read them, ${Object.keys(got.lists).length - 1} lists, and what it remembers.`);
} finally { rmSync(work, { recursive: true }); }
