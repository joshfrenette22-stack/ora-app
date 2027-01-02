// What the car needs of the prayers, written into the phone app when it is built: the
// words in the pieces the voice reads, the lists' names, and the small pictures. The car
// runs without the web pages (ios/App/App/CarBook.swift reads this), so everything here
// comes from the same code the pages use, and the server knows the words.
//   node --experimental-transform-types --no-warnings --import ./scripts/ts-hooks.mjs mobile/scripts/car.mjs <folder>

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { cutPlate } from '../../scripts/plate-cuts.mjs';
import { DEVOTIONS, HOURS, WEEKDAY_SET } from '../../src/data/content.ts';
import { DIVINE_MERCY_STEPS } from '../../src/data/divineMercy.ts';
import { HOLY_FACE_STEPS } from '../../src/data/holyFace.ts';
import { PRACTICE_LOVE, chapterSegments } from '../../src/data/practiceLove.ts';
import { PROTECTION, protBlockSpeech } from '../../src/data/protection.ts';
import { PRAYER_CATALOG } from '../../src/data/prayers.ts';
import { BOOKS, cite, placeOf } from '../../src/lib/bibleBooks.ts';
import { chapterPieces } from '../../src/lib/bibleText.ts';
import { coverOf } from '../../src/lib/covers.ts';
import { bookVerses } from '../../src/lib/dra.ts';
import { HOUR_KEYS } from '../../src/lib/hoursTypes.ts';
import { MOOD_OF_MYSTERIES, moodOfBook, moodOfPrayer } from '../../src/lib/moods.ts';
import { LOUDNESS } from '../../src/lib/music.ts';
import { PARA_REST, PART_REST, SPEEDS } from '../../src/lib/narration.ts';
import { SET_KEYS, buildSteps, mysteriesOf } from '../../src/lib/rosarySteps.ts';
import { asSpoken } from '../../src/lib/spoken.ts';
import { DEFAULT_VOICE, GOOGLE_DEFAULT_VOICE, VOICES, isOfferedVoice } from '../../src/lib/voices.ts';

const out = process.argv[2];
if (!out) throw Error('Say which folder to write to.');
mkdirSync(out + '/rows', { recursive: true });
mkdirSync(out + '/signs', { recursive: true });

const BETWEEN = 0.5; // the reader's own rest between passages that name none (lib/reader.ts)
const NTH = ['First', 'Second', 'Third', 'Fourth', 'Fifth'];

// Every different piece of text once; a prayer names its pieces by number.
const texts = [], numbers = new Map();
const piece = (text, rest = BETWEEN) => {
  if (!numbers.has(text)) { numbers.set(text, texts.length); texts.push({ t: text, s: asSpoken(text) !== text }); }
  return [numbers.get(text), rest];
};
const prayers = {};
/** parts: [name, words after it, cover, its pieces] */
const add = (id, { title, cover, mood, mark = 'devotion', place, parts }) => {
  let from = 0;
  prayers[id] = {
    title, cover, mood, mark, ...(place && { place }),
    parts: parts.map(([name, detail, own, pieces]) => { const part = { name, detail, cover: own ?? cover, from }; from += pieces.length; return part; }),
    pieces: parts.flatMap(([, , , pieces]) => pieces),
  };
};
/** Steps said on beads, cut where the group changes. */
const groupsOf = (steps) => steps.reduce((all, s) => {
  if (all.at(-1)?.[0].group === s.group) all.at(-1).push(s); else all.push([s]);
  return all;
}, []);
const said = (steps) => steps.map((s) => piece(s.speech));

for (const set of SET_KEYS) {
  const mysteries = mysteriesOf(set);
  const cover = (i) => coverOf('the Rosary', { label: `${mysteries[i].name} · Our Father` });
  const shared = { title: 'The Rosary', cover: 'rosary', mood: MOOD_OF_MYSTERIES[set], mark: 'rosary' };
  add(`rosary/${set}`, {
    ...shared, place: `rosary:${set}:all`,
    parts: groupsOf(buildSteps(set)).map((steps) => {
      const m = steps[0].mystery;
      return m < 0 ? [steps[0].part, '', null, said(steps)] : [`${NTH[m]} decade`, mysteries[m].name, cover(m), said(steps)];
    }),
  });
  mysteries.forEach(({ name }, i) => add(`rosary/${set}/${i}`, {
    ...shared, place: `rosary:${set}:${i}`, parts: [[`${NTH[i]} decade`, name, cover(i), said(buildSteps(set, i))]],
  }));
}
add('mercy', {
  title: 'Divine Mercy', cover: 'mercy', mood: moodOfPrayer('the Divine Mercy Chaplet'), place: 'divine-mercy',
  parts: groupsOf(DIVINE_MERCY_STEPS).map((steps) => {
    const n = steps[0].part.match(/^Decade (\d)/)?.[1];
    return [n ? `${NTH[n - 1]} decade` : steps[0].part, '', null, said(steps)];
  }),
});
const FACE = { open: 'Opening prayers', center: 'Three Years of Public Life', sorrows: 'The Seven Sorrows', words: 'The Seven Last Words', medal: 'On the medal', conclude: 'Closing prayers' };
add('holyface', {
  title: 'The Holy Face', cover: 'holyface', mood: moodOfPrayer('the Chaplet of the Holy Face'), place: 'holy-face',
  parts: groupsOf(HOLY_FACE_STEPS).map((steps) => [FACE[steps[0].group] ?? steps[0].heading, '', null, said(steps)]),
});
for (const [key, d] of Object.entries(DEVOTIONS)) {
  add(key, {
    title: key === 'michael' ? 'Prayer to St. Michael' : d.title, cover: key, mood: moodOfPrayer(d.title),
    parts: [['', '', null, d.blocks.filter((b) => b.type !== 'rule').map((b) => piece(b.text))]],
  });
}
add('protection', {
  title: 'Prayers for Protection', cover: 'protection', mood: moodOfPrayer('Prayers for Protection'), place: 'protection',
  parts: [['', '', null, PROTECTION.map(protBlockSpeech).filter(Boolean).map((text) => piece(text, PARA_REST))]],
});
PRACTICE_LOVE.chapters.forEach((c) => add(`audiobook/${c.id}`, {
  title: 'Audiobook', cover: 'audiobook', mood: moodOfPrayer(`${PRACTICE_LOVE.title}: ${c.number}`), place: `practice-love:${c.id}`,
  parts: [[c.number, '', null, chapterSegments(PRACTICE_LOVE, c).map((s) => piece(s.text, PARA_REST))]],
}));

// A chapter of the Bible is its verses joined into paragraphs. The verses are in the app
// already (bible/text), so only where each paragraph ends is kept: its last verse, made
// negative when the voice is given other words than the page has.
const books = BOOKS.map((b) => ({
  slug: b.slug, name: b.name, label: b.label, title: b.title, cover: coverOf('The Bible', { label: cite(b, 1) }), mood: moodOfBook(b.group),
  ends: bookVerses(b.name).map((verses, i) => chapterPieces(b, i + 1, verses).slice(1).map((p) => (asSpoken(p.text) === p.text ? p.to : -p.to))),
}));

// The lectionary's short names ("1 Jn") and the ones the car shows ("1 John").
const short = {};
for (const [, name] of readFileSync(new URL('../../src/data/lectionary.json', import.meta.url), 'utf8').matchAll(/"((?:[1-3] )?[A-Z][A-Za-z]+) \d+/g)) {
  const book = placeOf(`${name} 1`)?.book;
  if (book) short[name] = book.name;
}

writeFileSync(out + '/prayers.json', JSON.stringify({
  texts, prayers, books, short,
  playlist: Object.fromEntries(PRAYER_CATALOG.map((p) => [p.id, { title: p.title, text: piece(p.text)[0], mood: moodOfPrayer(p.title), cover: coverOf('My Playlist', { label: p.title }) }])),
  audiobook: PRACTICE_LOVE.chapters.map((c) => c.id),
  hours: HOURS.map((h) => ({ name: h.name, key: HOUR_KEYS[h.name], en: h.en, time: h.time, cover: coverOf(h.name) })),
  week: WEEKDAY_SET, partRest: PART_REST, speeds: SPEEDS,
  voices: Object.fromEntries(VOICES.filter((v) => isOfferedVoice(v.id)).map((v) => [v.id, v.name])),
  voice: DEFAULT_VOICE, everyday: GOOGLE_DEFAULT_VOICE,
  loudness: LOUDNESS.map(({ key, gain }) => ({ key, gain })),
}));

// The pictures on the rows: a square of the engraving, and every book of the Bible has its own.
const ROWS = ['rosary', 'lectern', 'chalice', 'hands', 'compline', 'angelus', 'queen', 'mercy', 'holyface', 'michael', 'motherofgod', 'shepherd', 'allsouls', 'alphonsus', ...BOOKS.map((b) => b.plate)];
await Promise.all(ROWS.map(async (plate) => {
  const { data, w, top } = await cutPlate(plate, 240, 240);
  await sharp({ create: { width: 240, height: 240, channels: 3, background: '#FAF6EA' } })
    .composite([{ input: data, left: Math.round((240 - w) / 2), top }]).jpeg({ quality: 82 }).toFile(`${out}/rows/${plate.replace('/', '-')}.jpg`);
}));

// The signs on the tabs and the buttons, as drawn on design/boards/CarPlay.html. One
// colour: the car tints them. Apple asks for 24 points on a tab and 20 on a button.
const note = '<g transform="translate(-2.6 0)"><path d="M9 18V6l8-2v11"/><ellipse cx="6.7" cy="18" rx="2.4" ry="2"/><ellipse cx="14.7" cy="15.5" rx="2.4" ry="2"/></g>';
const bars = (loud) => [0, 1, 2].map((i) => `<path d="M${16.6 + i * 2.6} 18v-${3 + i * 3}" stroke-width="1.7" opacity="${i < loud ? 1 : 0.3}"/>`).join('');
const SIGNS = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2 2M16.7 16.7l2 2M5.3 18.7l2-2M16.7 7.3l2-2"/>',
  pray: '<path d="M12 3v18M6.5 8.5h11"/>',
  readings: '<path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/>',
  bible: '<path d="M6 3h13v18H7a2 2 0 0 1-2-2V4a1 1 0 0 1 1-1zM5 19a2 2 0 0 1 2-2h12M12 6.5v7M9.5 9h5"/>',
  back10: '<path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.5h4.5"/><path d="M9.6 9.6v5.4M9.6 9.6l-1.2.9" stroke-width="1.5"/><rect x="12" y="9.6" width="3.4" height="5.4" rx="1.7" stroke-width="1.5"/>',
  'music-none': note + '<path d="M3 3l18 19"/>',
  'music-quiet': note + bars(1), 'music-medium': note + bars(2), 'music-fuller': note + bars(3),
};
await Promise.all(Object.entries(SIGNS).map(([name, art]) =>
  sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${art}</svg>`))
    .png().toFile(`${out}/signs/${name}.png`)));
