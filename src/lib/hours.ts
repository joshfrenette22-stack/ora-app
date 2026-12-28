// The Liturgy of the Hours for each day (server-side only: it reads the whole Bible).
//
// src/data/hours/days.json says, day by day, which psalms, antiphons, readings and
// prayers belong to each hour. The order follows the General Instruction of the
// Liturgy of the Hours and the calendar for the United States. The official English
// book is under copyright, so none of its wording is here:
//   • Scripture is the Douay–Rheims (references only, rendered from dra.json).
//   • Antiphons, responses and prayers are translated from the Latin for Ora, or come
//     from older public-domain books. Intercessions are written for Ora.
//   • Hymns are Edward Caswall's and other public-domain translations.
//   • Second readings are public-domain translations of the Church Fathers.
// Where a hymn, prayer or second reading isn't the official choice, its part says so.
//
// Covered: November 29, 2026 (First Sunday of Advent) to December 31, 2027.
// scripts/check-hours.mjs opens every hour of every day.

import draData from "@/data/dra.json";
import dayData from "@/data/hours/days.json";
import fatherData from "@/data/hours/fathers.json";
import textData from "@/data/hours/texts.json";
import { ROSARY_PRAYERS } from "@/data/content";
import { PRAYER_CATALOG } from "@/data/prayers";
import { churchDay } from "./calendar";
import { easter } from "./churchYear";
import { renderPassage, withoutHebrewLetter } from "./dra";
import { shortName } from "./saintLives";
import type { HourBlock, HourKey, HourOfDay, HourPart } from "./hoursTypes";
import { massDay } from "./massReadings";

const DRA = draData as Record<string, Record<string, Record<string, string>>>;

// ── What the data files hold ──────────────────────────────────────────────────

/** An id, or an id followed by the Latin first line of the official hymn it stands in for. */
type HymnRef = string | [string, string];

interface StoredHour {
  /** The Easter Vigil takes the place of this hour. */
  vigil?: 1;
  h?: HymnRef;
  /** Each antiphon with the psalms said under it. */
  p?: [string, string[]][];
  /** Versicle, short reading, its responsory, gospel canticle antiphon, intercessions. */
  v?: string;
  s?: string;
  b?: string;
  g?: string;
  i?: string;
  /** Office of Readings: first and second reading, each with its responsory. */
  r1?: string;
  q1?: string;
  r2?: string;
  q2?: string;
  /** Whom the official book reads, when r2 is someone else ("?" when unnamed). */
  n2?: string;
  td?: 1;
  /** Closing prayer; ends in "-" when it isn't the official one. */
  c?: string;
}
interface StoredDay {
  /** Position in `hours`: readings, morning, midmorning, midday, midafternoon, evening, night. */
  h: number[];
  /** Antiphon of the Invitatory. */
  inv: string;
  /** Week of the four-week psalter. */
  w: number;
  /** Evening and Night Prayer already belong to tomorrow. */
  v1?: 1;
}
interface Passage { c: string; r: string }
/** A line of a long responsory: a passage, or words of the Church. */
type Line = Passage | { t: string };

const DAYS = dayData as unknown as { dates: Record<string, StoredDay>; hours: StoredHour[] };
const TEXTS = textData as unknown as {
  psalms: Record<string, { l: string; r: string; c?: string }>;
  antiphons: Record<string, string>;
  versicles: Record<string, string>;
  responsories: Record<string, string>;
  short: Record<string, Passage>;
  first: Record<string, Passage>;
  verses: Record<string, Line[]>;
  hymns: Record<string, { l: string; t: string }>;
  prayers: Record<string, string>;
  intercessions: Record<string, { o: string; r: string; p: string[] }>;
};
const FATHERS = fatherData as Record<string, { l: string; c?: string; t: string }>;

const ORDER: HourKey[] = ["readings", "morning", "midmorning", "midday", "midafternoon", "evening", "night"];
const TITLES: Record<HourKey, string> = {
  readings: "Office of Readings",
  morning: "Morning Prayer",
  midmorning: "Midmorning Prayer",
  midday: "Midday Prayer",
  midafternoon: "Midafternoon Prayer",
  evening: "Evening Prayer",
  night: "Night Prayer",
};

export const isHourKey = (key: string | null): key is HourKey => ORDER.includes(key as HourKey);

// ── Scripture ─────────────────────────────────────────────────────────────────

// Headings the Douay–Rheims prints inside a psalm's first verse, and the letters
// that divide Psalm 119. They are titles, not prayer.
const HEADING =
  /^(?:(?:Unto the end|An? (?:psalm|canticle|prayer|gradual)|The (?:psalm|prayer|praise|inscription|title)|For (?:David|the same David|the sons of Core)|To David|David|On the (?:first|second|fourth) day|Understanding|Of the sons of|Praise,? for|Alleluia)\b[^.]*\.\s*)+/i;

/**
 * Text of a stored reference: "Isaiah|12:~1,2-6", "Luke|1:46-55&Daniel|3:57". A verse
 * marked "~" loses the words that introduce the speaker, "*" keeps only its first
 * sentence, and ">" only its last.
 */
function scripture(ref: string, separator: string): string {
  const lines: string[] = [];
  for (const piece of ref.split("&")) {
    const [book, places] = piece.split("|");
    for (const place of places.split(";")) {
      const [chapter, verses] = place.split(":");
      for (const token of verses.split(",")) {
        const [from, to = from] = token.replace(/[~>*]/g, "").split("-").map(Number);
        for (let v = from; v <= to; v++) {
          let text = DRA[book]?.[chapter]?.[String(v)];
          // A few verses are printed as one with the verse before them.
          if (!text) continue;
          text = withoutHebrewLetter(book, text);
          if (book === "Psalm") {
            if (v === 1) text = text.replace(HEADING, "");
            // The Alleluia printed after the last psalms belongs to the one that follows.
            text = text.replace(/[:.]?\s*Alleluia\.?\s*$/i, ".");
          }
          if (token.startsWith("~")) {
            text = text.replace(/^.*?(?:\bsaid:|\bsaying[:,]|to them:|that day:|of Juda\.)\s*/, "").replace(/^./, (c) => c.toUpperCase());
          }
          if (token.endsWith("*")) text = text.match(/^.*?[.?!]/)?.[0] ?? text;
          if (token.startsWith(">")) text = text.match(/[^.?!]+[.?!]\s*$/)?.[0].trim() ?? text;
          lines.push(text.trim());
        }
      }
    }
  }
  return lines.join(separator);
}

// ── Texts that don't change ───────────────────────────────────────────────────

const GLORY_TO = "Glory be to the Father, and to the Son, and to the Holy Spirit.";
const GLORY = ROSARY_PRAYERS.glory;
const CONTRITION = PRAYER_CATALOG.find((p) => p.id === "act-contrition")!.text;

const TE_DEUM = `We praise thee, O God: we acknowledge thee to be the Lord.
All the earth doth worship thee, the Father everlasting.
To thee all Angels cry aloud: the Heavens, and all the Powers therein.
To thee Cherubim and Seraphim continually do cry:
Holy, Holy, Holy, Lord God of hosts;
Heaven and earth are full of the majesty of thy glory.
The glorious company of the Apostles praise thee.
The goodly fellowship of the Prophets praise thee.
The noble army of Martyrs praise thee.
The holy Church throughout all the world doth acknowledge thee:
The Father of an infinite majesty;
Thine adorable, true, and only Son;
Also the Holy Spirit, the Comforter.
Thou art the King of glory, O Christ.
Thou art the everlasting Son of the Father.
When thou tookest upon thee to deliver man, thou didst not abhor the Virgin's womb.
When thou hadst overcome the sharpness of death, thou didst open the kingdom of heaven to all believers.
Thou sittest at the right hand of God, in the glory of the Father.
We believe that thou shalt come to be our Judge.
We therefore pray thee, help thy servants, whom thou hast redeemed with thy precious Blood.
Make them to be numbered with thy Saints in glory everlasting.
O Lord, save thy people, and bless thine heritage.
Govern them, and lift them up for ever.
Day by day we magnify thee;
And we worship thy Name, ever world without end.
Vouchsafe, O Lord, to keep us this day without sin.
O Lord, have mercy upon us, have mercy upon us.
O Lord, let thy mercy be upon us, as our trust is in thee.
O Lord, in thee have I trusted: let me never be confounded.`;

const MARIAN = {
  alma: ["Alma Redemptoris Mater", "Mother of Christ, hear thou thy people's cry,\nStar of the deep, and portal of the sky!\nMother of him who thee from nothing made,\nSinking we strive, and call to thee for aid:\nOh, by that joy which Gabriel brought to thee,\nThou Virgin first and last, let us thy mercy see."],
  ave: ["Ave Regina Caelorum", "Hail, O Queen of heaven, enthroned!\nHail, by Angels Mistress owned!\nRoot of Jesse, Gate of morn,\nWhence the world's true Light was born.\nGlorious Virgin, joy to thee,\nLoveliest whom in heaven they see:\nFairest thou where all are fair,\nPlead with Christ our sins to spare."],
  regina: ["Regina Caeli", "O Queen of heaven, rejoice, alleluia:\nFor he whom thou didst merit to bear, alleluia,\nHath risen, as he said, alleluia.\nPray for us to God, alleluia."],
  salve: ["Salve Regina", ROSARY_PRAYERS.queen],
} as const;

const block = (style: HourBlock["style"], text: string, silent = false): HourBlock => ({ style, text, ...(silent ? { silent: true } : {}) });

// ── Seasons ───────────────────────────────────────────────────────────────────

/** Days after Easter Sunday; negative before it. */
const fromEaster = (date: Date) => Math.round((+date - easter(date.getUTCFullYear())) / 86_400_000);
const isLent = (n: number) => n >= -46 && n < 0;
const isEastertide = (n: number) => n >= 0 && n <= 49;

/** The antiphon of Our Lady that closes Night Prayer. */
function marian(date: Date): readonly [string, string] {
  const n = fromEaster(date);
  const md = date.toISOString().slice(5, 10);
  if (isEastertide(n)) return MARIAN.regina;
  if (md < "02-02") return MARIAN.alma;
  if (n < -3) return MARIAN.ave;
  if (n < 0) return MARIAN.salve;
  // Advent begins on the Sunday between November 27 and December 3.
  const christmas = new Date(Date.UTC(date.getUTCFullYear(), 11, 25));
  const advent = +christmas - ((christmas.getUTCDay() || 7) + 21) * 86_400_000;
  return +date >= advent ? MARIAN.alma : MARIAN.salve;
}

// ── Building an hour ──────────────────────────────────────────────────────────

/** Ids ending in "+" belong to Eastertide, and gain its Alleluia. */
const plain = (id: string) => id.replace(/\+$/, "");
const isEasterText = (id: string) => id.endsWith("+");

function antiphon(id: string): string {
  if (id.startsWith("all3")) return "Alleluia, alleluia, alleluia.";
  const text = TEXTS.antiphons[plain(id)];
  return isEasterText(id) && !/alleluia\W*$/i.test(text) ? text.replace(/[.!]?$/, (end) => `${end || "."} Alleluia.`) : text;
}

/** "…, alleluia." after a line of dialogue in Eastertide. */
const withAlleluia = (text: string, times: 1 | 2) => text.replace(/[.,;:!]?$/, times === 2 ? ", alleluia, alleluia." : ", alleluia.");

function versicle(id: string): HourBlock[] {
  const [v, r] = TEXTS.versicles[plain(id)].split(" | ");
  const e = isEasterText(id);
  return [block("lead", e ? withAlleluia(v, 1) : v), block("answer", e ? withAlleluia(r, 1) : r)];
}

/** Response, repeated; a verse; the end of the response; Glory be; the response again. */
function shortResponsory(id: string): HourBlock[] {
  const [a, half = "", c = ""] = TEXTS.responsories[plain(id)].split(" | ").map((t) => t.trim());
  if (!c) return [block("answer", a)];
  // The second half begins with a capital only where it stands alone.
  const b = !/[.!?:]$/.test(a) && !/^(?:I|O|God|Lord|Jesus|Christ|Mary|Israel|Alleluia)\b/.test(half) ? half.charAt(0).toLowerCase() + half.slice(1) : half;
  const e = isEasterText(id) && !/alleluia/i.test(b);
  const end = e ? "Alleluia, alleluia." : half.charAt(0).toUpperCase() + half.slice(1);
  const whole = e ? withAlleluia([a, b].filter(Boolean).join(" "), 2) : `${a} ${b}`.trim();
  return [
    block("lead", whole), block("answer", whole),
    block("lead", c), block("answer", end),
    block("lead", GLORY_TO), block("answer", whole),
  ];
}

const HYMN_NOTE = (latin: string) => `The official book has “${latin}…” here. This older hymn stands in for it, because no free English version of that one was found.`;

function hymn(ref: HymnRef): HourPart {
  const [id, instead] = typeof ref === "string" ? [ref] : ref;
  const { l, t } = TEXTS.hymns[id];
  return { label: "Hymn", ref: l, ...(instead ? { note: HYMN_NOTE(instead) } : {}), blocks: [block("verse", `${t} Amen.`)] };
}

/** The psalms, each closed by the Glory Be and its antiphon. */
function psalms(list: [string, string[]][]): HourPart[] {
  return list.flatMap(([ant, keys]) => {
    const say = antiphon(ant);
    return keys.flatMap((key, i): HourPart[] => {
      const { l, r, c } = TEXTS.psalms[key];
      const last = i === keys.length - 1;
      const psalm: HourPart = {
        label: c ? l : "Psalm",
        ref: c ?? l,
        blocks: [...(i === 0 ? [block("antiphon", say)] : []), block("verse", scripture(r, "\n"))],
      };
      // The canticle of the three young men blesses the Trinity in its own words.
      const glory = !/^Daniel 3:57-88/.test(c ?? "");
      if (!glory) return [{ ...psalm, blocks: [...psalm.blocks, block("antiphon", say, true)] }];
      return [psalm, { label: "Glory Be", blocks: [block("prose", GLORY), ...(last ? [block("antiphon", say, true)] : [])] }];
    });
  });
}

function gospelCanticle(name: string, cite: string, ref: string, ant: string): HourPart[] {
  const say = antiphon(ant);
  return [
    { label: name, ref: cite, blocks: [block("antiphon", say), block("verse", scripture(ref, "\n"))] },
    { label: "Glory Be", blocks: [block("prose", GLORY), block("antiphon", say, true)] },
  ];
}

const PRAYER_NOTE = "An older prayer of the Church for this day or hour. The official book has a different one here.";

function closingPrayer(id: string, long: boolean): HourPart {
  const own = id.replace(/-$/, "");
  const text = TEXTS.prayers[own] ?? TEXTS.prayers[id];
  const toSon = /^(?:O )?(?:Lord )?Jesus Christ\b|^O God, in whose passion|^O God, who in this wonderful Sacrament|thy most holy Mother:|O Lord, who hast said:/i.test(text);
  const same = /\bth(?:y|ine) (?:only[- ]begotten |beloved |only )*Son\b|our Lord Jesus Christ/i.test(text) ? "the same " : "";
  const end = toSon
    ? "Who livest and reignest with God the Father, in the unity of the Holy Spirit, one God, for ever and ever. Amen."
    : long
      ? `Through ${same}our Lord Jesus Christ, thy Son, who liveth and reigneth with thee in the unity of the Holy Spirit, one God, for ever and ever. Amen.`
      : `Through ${same}Christ our Lord. Amen.`;
  return { label: "Prayer", ...(id.endsWith("-") ? { note: PRAYER_NOTE } : {}), blocks: [block("prose", `${text} ${end}`)] };
}

function intercessions(key: string): HourPart[] {
  const { o, r, p } = TEXTS.intercessions[key];
  return [
    { label: "Intercessions", blocks: [block("lead", o), block("answer", r), ...p.flatMap((x) => [block("lead", x), block("answer", r)])] },
    { label: "The Lord's Prayer", blocks: [block("prose", ROSARY_PRAYERS.our)] },
  ];
}

/** The two or three verses said after a long reading. */
function longResponsory(id: string): HourPart[] {
  const verses = TEXTS.verses[id];
  if (!verses?.length) return [];
  const from = verses.flatMap((v) => ("c" in v ? [v.c] : [])).join(" · ");
  return [{ label: "Responsory", ...(from ? { ref: from } : {}), blocks: verses.map((v, i) => block(i ? "lead" : "answer", "t" in v ? v.t : scripture(v.r, " "))) }];
}

const reading = (label: string, { c, r }: Passage): HourPart => ({ label, ref: c, blocks: [block("prose", scripture(r, " "))] });

function secondReading(x: StoredHour): HourPart {
  const { l, c, t } = FATHERS[x.r2!];
  const who = x.n2 === "?" ? "a different text" : x.n2;
  return {
    label: "Second Reading",
    ref: c ? `${l} (${c})` : l,
    ...(x.n2 ? { note: `The official book reads ${who} here, in a translation that isn't free to use. This reading from the Church's older library takes its place.` } : {}),
    blocks: [block("prose", t)],
  };
}

const teDeum: HourPart = { label: "Te Deum", blocks: [block("verse", TE_DEUM)] };

/** What the Office of Readings becomes on Easter Sunday. */
function vigilReadings(): HourPart[] {
  const cites: [string, string][] = [
    ["First Reading", "Ex 14:15-31; 15:1"], ["Canticle of Moses", "Ex 15:1-6, 17-18"],
    ["Second Reading", "Ez 36:16-28"], ["Psalm", "Ps 42:3, 5; 43:3, 4"],
    ["Third Reading", "Rom 6:3-11"], ["Psalm", "Ps 118:1-2, 16-17, 22-23"],
    ["Gospel", "Mk 16:1-7"],
  ];
  const FULL: Record<string, string> = { Ex: "Exodus", Ez: "Ezekiel", Ps: "Psalm", Rom: "Romans", Mk: "Mark" };
  return [
    ...cites.map(([label, cite]): HourPart => ({
      label,
      ref: cite.replace(/^\w+/, (b) => FULL[b]),
      blocks: [block("prose", renderPassage(cite)!.text)],
    })),
    teDeum,
  ];
}

/** Days outside the stored range borrow a plain weekday with the same psalms. */
function standIn(date: Date): string {
  const weeks = Math.floor((+date - Date.UTC(2027, 10, 28)) / 604_800_000);
  const week = (((weeks % 4) + 4) % 4) + 1;
  const found = Object.keys(DAYS.dates).find((iso) => {
    const day = massDay(iso);
    return iso > "2027-05-31" && DAYS.dates[iso].w === week && new Date(`${iso}T00:00:00Z`).getUTCDay() === date.getUTCDay()
      && day?.color === "green" && (day.rank === "feria" || day.rank === "sunday");
  });
  return found!;
}

const BEYOND = "Ora's calendar for the Hours runs from November 29, 2026 to December 31, 2027. For this date it gives an ordinary day of the four-week psalter, without the day's own feast or season.";

/** A note for the few evenings and nights that depend on where you'll be. */
function dayNote(n: number, hour: HourKey): string | undefined {
  if (n === 0 && hour === "readings") return "The Easter Vigil takes the place of the Office of Readings today. If you were at the Vigil, you have already prayed it.";
  if (n === -3 && hour === "evening") return "If you are at the evening Mass of the Lord's Supper, it takes the place of Evening Prayer.";
  if (n === -2 && hour === "evening") return "If you are at the afternoon liturgy of the Lord's Passion, it takes the place of Evening Prayer.";
  if (n === -1 && hour === "night") return "If you are going to the Easter Vigil, it takes the place of Night Prayer.";
  return undefined;
}

const isoOf = (date: Date) => date.toISOString().slice(0, 10);

/** One hour of one day, ready to pray. */
export async function hourOfDay(date: Date, hour: HourKey): Promise<HourOfDay> {
  const iso = isoOf(date);
  const covered = iso in DAYS.dates;
  const day = DAYS.dates[covered ? iso : standIn(date)];
  const x = DAYS.hours[day.h[ORDER.indexOf(hour)]];

  // From Evening Prayer I on, the day being kept is tomorrow's.
  const eve = !!day.v1 && (hour === "evening" || hour === "night");
  const kept = eve ? new Date(+date + 86_400_000) : date;
  const kind = await churchDay(kept);
  const n = fromEaster(date);
  const note = covered ? dayNote(n, hour) : BEYOND;
  const alleluia = isLent(n) ? [] : [block("answer", "Alleluia.")];

  const opening: HourPart = {
    label: "Opening",
    blocks: [block("lead", "O God, come to my assistance."), block("answer", "O Lord, make haste to help me."), block("prose", GLORY), ...alleluia],
  };
  const parts: HourPart[] = [];
  if (x.vigil) parts.push(...vigilReadings());
  else {
    parts.push(opening);
    if (hour === "night") {
      parts.push({
        label: "Examination of Conscience",
        blocks: [
          block("lead", "Let us look back over this day in the presence of God: give thanks for what was good, and ask pardon for what was not."),
          block("prose", CONTRITION),
        ],
      });
    }
    parts.push(hymn(x.h!), ...psalms(x.p!));

    if (hour === "readings") {
      parts.push(
        ...(x.v ? [{ label: "Verse", blocks: versicle(x.v) }] : []),
        reading("First Reading", TEXTS.first[x.r1!]), ...(x.q1 ? longResponsory(x.q1) : []),
        secondReading(x), ...(x.q2 ? longResponsory(x.q2) : []),
        ...(x.td ? [teDeum] : []),
      );
    } else {
      parts.push(reading("Reading", TEXTS.short[x.s!]));
      if (x.v) parts.push({ label: "Verse", blocks: versicle(x.v) });
      if (x.b) parts.push({ label: "Responsory", blocks: shortResponsory(x.b) });
    }
    if (hour === "morning") parts.push(...gospelCanticle("Canticle of Zechariah", "Luke 1:68-79", "Luke|1:68-79", x.g!));
    if (hour === "evening") parts.push(...gospelCanticle("Canticle of Mary", "Luke 1:46-55", "Luke|1:~46,47-55", x.g!));
    if (hour === "night") parts.push(...gospelCanticle("Canticle of Simeon", "Luke 2:29-32", "Luke|2:29-32", x.g!));
    if (x.i) parts.push(...intercessions(x.i));
    parts.push(closingPrayer(x.c!, hour === "readings" || hour === "morning" || hour === "evening"));

    if (hour === "morning" || hour === "evening") {
      parts.push({ label: "Blessing", blocks: [block("prose", "May the Lord bless us, and keep us from all evil, and bring us to everlasting life. Amen.")] });
    } else if (hour === "night") {
      const [title, text] = marian(date);
      parts.push(
        { label: "Blessing", blocks: [block("prose", "May the Lord Almighty grant us a quiet night and a perfect end. Amen.")] },
        { label: "Antiphon of Our Lady", ref: title, blocks: [block("verse", text)] },
      );
    } else {
      parts.push({ label: "Closing", blocks: [block("lead", "Let us bless the Lord."), block("answer", "Thanks be to God.")] });
    }
  }

  const invitatory: HourPart[] = [
    { label: "Invitatory", blocks: [block("lead", "O Lord, open thou my lips."), block("answer", "And my mouth shall declare thy praise.")] },
    ...psalms([[day.inv, ["ZALM95"]]]),
  ];

  return {
    date: iso,
    hour,
    title: eve && hour === "evening" ? "Evening Prayer I" : TITLES[hour],
    name: kind.name,
    // An ordinary weekday has no rank worth naming.
    ...(kind.rank !== "feria" || kind.feast || kind.rankLabel === kind.label ? { rank: kind.rankLabel } : {}),
    color: kind.color,
    label: kind.label,
    psalterWeek: (eve && DAYS.dates[isoOf(kept)]?.w) || day.w,
    optional: eve ? [] : kind.optional.map(shortName),
    ...(note ? { note } : {}),
    parts,
    ...((hour === "readings" || hour === "morning") && !x.vigil ? { invitatory } : {}),
  };
}

/** Every hour of a day, for the checks and for what may be read aloud. */
export const hoursOfDay = (date: Date) => Promise.all(ORDER.map((hour) => hourOfDay(date, hour)));
