// Opens every hour of every day Ora's Liturgy of the Hours covers, and checks that it
// is complete and follows the calendar. Nothing reaches the network.
// Run with: node scripts/check-hours.mjs   (Node 22.15+; no install needed)

import { registerHooks } from "node:module";
import "./ts-hooks.mjs";

// The calendar package isn't needed here: names and ranks come from lectionary.json.
registerHooks({
  resolve: (specifier, context, next) => specifier === "romcal"
    ? { url: `data:text/javascript,${encodeURIComponent("export default { calendarFor: async () => [] };")}`, shortCircuit: true }
    : next(specifier, context),
});

const { hoursOfDay } = await import("../src/lib/hours.ts");
const { massDay } = await import("../src/lib/massReadings.ts");
const { hourPartSpeech } = await import("../src/lib/narration.ts");

const utc = (iso) => new Date(`${iso}T00:00:00Z`);
const shift = (iso, days) => new Date(+utc(iso) + days * 86_400_000).toISOString().slice(0, 10);
const between = (iso, a, b) => iso >= a && iso <= b;

const FIRST = "2026-11-29", LAST = "2027-12-31";
const ASH_WEDNESDAY = "2027-02-10", EASTER = "2027-03-28", PENTECOST = "2027-05-16";

// Night Prayer runs through one week all year: psalms by weekday, Sunday first.
const NIGHT = ["Psalm 91", "Psalm 86", "Psalm 143:1-11", "Psalm 31:2-6 Psalm 130", "Psalm 16", "Psalm 88", "Psalm 4 Psalm 134"];

const problems = [];
const seenPsalms = new Set();
let hours = 0, parts = 0;

for (let iso = FIRST; iso <= LAST; iso = shift(iso, 1)) {
  const bad = (what) => problems.push(`${iso} ${what}`);
  const day = massDay(iso), next = massDay(shift(iso, 1));
  const weekday = utc(iso).getUTCDay();
  const lent = between(iso, ASH_WEDNESDAY, shift(EASTER, -1));
  const [readings, morning, midmorning, midday, midafternoon, evening, night] = await hoursOfDay(utc(iso));
  const all = [readings, morning, midmorning, midday, midafternoon, evening, night];
  const labels = (h) => h.parts.map((p) => p.label);
  const refs = (h) => h.parts.filter((p) => /^(Psalm|Canticle)/.test(p.label)).map((p) => p.ref);
  const words = (h) => h.parts.map(hourPartSpeech).join("\n");

  for (const h of all) {
    hours++;
    for (const p of [...h.parts, ...(h.invitatory ?? [])]) {
      parts++;
      if (!p.label || !p.blocks.length) bad(`${h.hour}: a part has no words`);
      if (p.ref === p.label) bad(`${h.hour}: "${p.label}" repeats itself`);
      const text = hourPartSpeech(p);
      if (text.length > 15_000) bad(`${h.hour} ${p.label}: too long to read aloud`);
      for (const b of p.blocks) {
        if (!b.text?.trim() || /\bundefined\b|\bnull\b|\bNaN\b|\[object|  |[~{}<>\\|]/.test(b.text)) bad(`${h.hour} ${p.label}: broken text "${b.text?.slice(0, 80)}"`);
      }
      // The old "Jesu" of the hymns reads as a misspelling. Latin titles keep it.
      if (/\bJesu\b/i.test(text)) bad(`${h.hour} ${p.ref}: "Jesu" for "Jesus"`);
      // Old short spellings ("cleans’d", "Heav’n", "th’ eternal") are written out: a voice spells them.
      const short = text.match(/\b(?:[a-z]{2,}[’']d|[a-z]+v[’']n(?:s|ly)?|pow[’']r|[a-z]+[’'](?:ning|ring)|th[’'])(?![a-z])/i);
      if (short) bad(`${h.hour} ${p.ref}: "${short[0]}" is an old short spelling`);
      const odd = text.match(/\bver\. \d|&c|\bviz\b|\bi\.e\.|[æœ]|\b(?:etherial|controul|recal|intreat)\b/i);
      if (odd) bad(`${h.hour} ${p.ref}: the voice trips on "${odd[0]}"`);
      if (/^Lam/.test(p.ref ?? "") && /\b(Aleph|Beth|Ghimel|Daleth|He|Vau|Zain|Heth|Teth|Jod|Caph|Lamed|Mem|Nun|Samech|Ain|Phe|Sade|Coph|Res|Sin|Thau)\. /.test(text)) bad(`${h.hour} ${p.ref}: a Hebrew letter is read aloud`);
      if (/^Psalm/.test(p.ref ?? "") && p.label === "Psalm") {
        seenPsalms.add(Number(p.ref.match(/\d+/)[0]));
        const verses = p.blocks.find((b) => b.style === "verse")?.text ?? "";
        if (/^(Unto the end|A psalm|A canticle|A gradual|For David|Alleluia|Of David|Understanding)/i.test(verses)) bad(`${h.hour} ${p.ref}: its title is read as prayer`);
        if (/\b(ALEPH|BETH|GIMEL|ZAIN|HETH|TETH|LAMED|SAMECH|COPH)\b/.test(verses)) bad(`${h.hour} ${p.ref}: a Hebrew letter is read as prayer`);
      }
    }
    if (lent && /alleluia/i.test(words(h))) bad(`${h.hour}: Alleluia in Lent`);
    if (h.note?.includes("calendar for the Hours")) bad(`${h.hour}: treated as outside the calendar`);
  }

  // Each hour has its parts, in order.
  const order = (h, ...want) => {
    const have = labels(h);
    let at = -1;
    for (const w of want) {
      const i = have.indexOf(w, at + 1);
      if (i < 0) return bad(`${h.hour}: no ${w} in its place`);
      at = i;
    }
  };
  if (iso !== EASTER) {
    order(readings, "Opening", "Hymn", "Glory Be", "First Reading", "Responsory", "Second Reading", "Prayer", "Closing");
    if (refs(readings).length !== 3) bad("readings: not three psalms");
  }
  for (const h of [morning, evening]) {
    order(h, "Opening", "Hymn", "Reading", "Responsory", h === morning ? "Canticle of Zechariah" : "Canticle of Mary", "Intercessions", "The Lord's Prayer", "Prayer", "Blessing");
    if (refs(h).length !== 4) bad(`${h.hour}: not three psalms and a gospel canticle`);
  }
  for (const h of [midmorning, midday, midafternoon]) {
    order(h, "Opening", "Hymn", "Reading", "Verse", "Prayer", "Closing");
    if (refs(h).length !== 3) bad(`${h.hour}: not three psalms`);
  }
  order(night, "Opening", "Examination of Conscience", "Hymn", "Reading", "Responsory", "Canticle of Simeon", "Prayer", "Blessing", "Antiphon of Our Lady");

  // The day's rank decides the Te Deum and Evening Prayer I.
  const octave = between(iso, "2026-12-25", "2027-01-01") || between(iso, EASTER, shift(EASTER, 7)) || iso >= "2027-12-25";
  const teDeum = iso !== "2027-11-02" && (octave || ["solemnity", "feast"].includes(day.rank) || (day.rank === "sunday" && !lent));
  if (labels(readings).includes("Te Deum") !== teDeum) bad(`readings: Te Deum should ${teDeum ? "" : "not "}be said`);
  // Sundays and solemnities begin the evening before, unless that evening outranks them.
  const outranked = between(iso, shift(EASTER, -3), shift(EASTER, 5)) || ["2027-04-04", "2027-11-01", "2027-12-25"].includes(iso);
  const eve = iso === LAST || !!next && !outranked && (["solemnity", "sunday"].includes(next.rank) || shift(iso, 1) === "2027-01-10" || (utc(iso).getUTCDay() === 6 && next.rank === "feast"));
  if ((evening.title === "Evening Prayer I") !== eve) bad(`evening: ${evening.title} before ${next?.name ?? "a weekday"}`);

  // Night Prayer's psalms.
  const sundayLike = day.rank === "solemnity" || iso === "2027-11-02" || octave || between(iso, shift(EASTER, -3), EASTER);
  const want = refs(night).slice(0, -1).join(" ");
  const options = evening.title === "Evening Prayer I" ? [NIGHT[6]] : sundayLike ? [NIGHT[0], NIGHT[6]] : [NIGHT[weekday]];
  if (!options.includes(want)) bad(`night: ${want}, expected ${options.join(" or ")}`);

  // Our Lady's antiphon follows the season.
  const lady = night.parts.at(-1).ref;
  const wantLady = between(iso, EASTER, PENTECOST) ? "Regina Caeli" : iso < "2027-02-02" || iso >= "2027-11-28" ? "Alma Redemptoris Mater" : iso < "2027-03-25" ? "Ave Regina Caelorum" : "Salve Regina";
  if (lady !== wantLady) bad(`night: ${lady}, expected ${wantLady}`);

  // Four weeks of psalms, starting again at the first Sunday of each season.
  const sunday = utc(shift(iso, -weekday));
  const start = [["2027-11-28", 1], [shift(PENTECOST, 1), 6], [EASTER, 0], ["2027-02-14", 0], ["2027-02-07", 4], ["2027-01-10", 0], [FIRST, 0]].find(([from]) => iso >= from);
  const weeks = Math.round((+sunday - +utc(start[0])) / 604_800_000);
  const week = start[0] === "2027-11-28" ? (weeks % 4) + 1 : start[0] === shift(PENTECOST, 1) ? ((weeks + 6) % 4) + 1 : start[0] === "2027-02-07" ? (iso >= ASH_WEDNESDAY ? 4 : 1) : (weeks % 4) + 1;
  if (!octave && morning.psalterWeek !== week && !between(iso, "2026-12-25", "2027-01-09")) bad(`psalter week ${morning.psalterWeek}, expected ${week}`);
}

// Every psalm is prayed over the year but the three the Liturgy leaves out (GILH 131).
for (let n = 1; n <= 150; n++) {
  const left = [58, 83, 109].includes(n);
  if (n !== 95 && seenPsalms.has(n) === left) problems.push(`Psalm ${n} is ${left ? "" : "never "}prayed`);
}

// Dates beyond the calendar still open, and say so.
for (let iso = shift(LAST, 1); iso <= "2028-02-05"; iso = shift(iso, 1)) {
  for (const h of await hoursOfDay(utc(iso))) if (!h.parts.length || !h.note) problems.push(`${iso} ${h.hour}: no stand-in`);
}

if (problems.length) {
  console.error(problems.slice(0, 60).join("\n"));
  console.error(`${problems.length} problems in ${hours} hours`);
  process.exit(1);
}
console.log(`OK: ${hours} hours, ${FIRST} to ${LAST}, ${parts} parts, all complete and in season.`);
