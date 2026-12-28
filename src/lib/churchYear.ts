// The shape of the Church year, worked out from the date of Easter: seasons, weeks,
// what to call a day with no feast of its own, and the days of fasting and of
// obligation. No packages and no data files, so any page may use it.
//
// The names, ranks and colors of the feasts themselves come from calendar.ts.
// Rules follow the U.S. bishops' calendar and norms: Epiphany on the Sunday from
// January 2 to 8, the Ascension on Sunday in most provinces, Corpus Christi on Sunday.

import type { LitColor } from "./liturgical";

const DAY = 86_400_000;
const utc = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d);
const dow = (t: number) => new Date(t).getUTCDay();
/** The Sunday on or before a day. */
const sundayOf = (t: number) => t - dow(t) * DAY;

const ORDINALS = [
  "", "First", "Second", "Third", "Fourth", "Fifth", "Sixth", "Seventh", "Eighth", "Ninth", "Tenth",
  "Eleventh", "Twelfth", "Thirteenth", "Fourteenth", "Fifteenth", "Sixteenth", "Seventeenth", "Eighteenth", "Nineteenth", "Twentieth",
];
export function ordinal(n: number): string {
  if (n <= 20) return ORDINALS[n];
  return n === 30 ? "Thirtieth" : `${n > 30 ? "Thirty" : "Twenty"}-${ORDINALS[n % 10]}`;
}
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Easter Sunday (Gregorian), by the anonymous algorithm. */
export function easter(year: number): number {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return utc(year, Math.floor(n / 31), (n % 31) + 1);
}

/** The First Sunday of Advent in a calendar year: the fourth Sunday before Christmas. */
const adventStart = (year: number) => sundayOf(utc(year, 12, 24)) - 21 * DAY;

/** Epiphany and the Baptism of the Lord, which closes the Christmas season. */
function christmasEnd(year: number): { epiphany: number; baptism: number } {
  const epiphany = sundayOf(utc(year, 1, 8));
  // When Epiphany falls on January 7 or 8, the Baptism of the Lord is the next day.
  const late = epiphany >= utc(year, 1, 7);
  return { epiphany, baptism: epiphany + (late ? 1 : 7) * DAY };
}

export type Season = "Advent" | "Christmas" | "Ordinary Time" | "Lent" | "Triduum" | "Easter";

export interface ChurchYearDay {
  season: Season;
  /** The season as shown to people, such as "Lent · Week 3". */
  label: string;
  /** What to call the day when no feast falls on it, such as "Tuesday of the Third Week of Lent". */
  dayName: string;
  /** The season's own color for the day. */
  color: LitColor;
  /** A sentence or two about this part of the year. */
  note: string;
}

const NOTES = {
  advent: "Advent is the Church’s time of waiting. We remember how Israel longed for the Savior, and we get ready to welcome him at Christmas and when he comes again.",
  lateAdvent: "Christmas is close. In these last days of Advent the Gospel turns to Mary, Joseph and the people around them just before Jesus was born.",
  octaveChristmas: "Christmas is too great for one day. The Church keeps it for eight, from December 25 to January 1.",
  christmas: "The Christmas season goes on until the Baptism of the Lord. The Church keeps looking at the child in the manger and at who he is.",
  ordinary: "In Ordinary Time the Church walks through the life and teaching of Jesus week by week. Green stands for growth.",
  ashDays: "Lent has begun: forty days of prayer, fasting and giving, to come back to God and be ready for Easter.",
  lent: "Lent is forty days of prayer, fasting and giving. The Church sets aside the Alleluia and turns back to God, on the way to Easter.",
  holyWeek: "This is Holy Week. The Church stays close to Jesus in the last days before his Passion.",
  triduum: "These are the three holiest days of the year, from the evening of Holy Thursday to Easter Sunday.",
  octaveEaster: "The Church keeps Easter for eight days as one great feast. The Alleluia is back, and every day is a solemnity.",
  easter: "Easter lasts fifty days, until Pentecost. The Church reads from the Acts of the Apostles and sings the Alleluia for the risen Lord.",
} as const;

/** Season, week and plain name of any day. */
export function churchYearDay(date: Date): ChurchYearDay {
  const y = date.getUTCFullYear();
  const t = utc(y, date.getUTCMonth() + 1, date.getUTCDate());
  const wd = WEEKDAYS[dow(t)];
  const sunday = dow(t) === 0;
  const E = easter(y);
  const ash = E - 46 * DAY, pentecost = E + 49 * DAY;
  const { epiphany, baptism } = christmasEnd(y);
  const advent = adventStart(y), christmas = utc(y, 12, 25);
  const weekFrom = (start: number) => Math.floor((t - start) / (7 * DAY)) + 1;
  const make = (season: Season, label: string, dayName: string, color: LitColor, note: string): ChurchYearDay => ({ season, label, dayName, color, note });

  if (t >= christmas) {
    const n = (t - christmas) / DAY + 1;
    return make("Christmas", "Christmas season", n === 1 ? "Christmas Day" : `${ordinal(n)} Day in the Octave of Christmas`, "white", NOTES.octaveChristmas);
  }
  if (t <= baptism) {
    const name = t === utc(y, 1, 1) ? "Octave Day of Christmas"
      : t === epiphany ? "The Epiphany of the Lord"
      : t === baptism ? "The Baptism of the Lord"
      : t < epiphany ? `${wd} of the Christmas Season` : `${wd} after Epiphany`;
    return make("Christmas", "Christmas season", name, "white", t === utc(y, 1, 1) ? NOTES.octaveChristmas : NOTES.christmas);
  }
  if (t >= advent) {
    const w = weekFrom(advent);
    const late = date.getUTCMonth() === 11 && date.getUTCDate() >= 17;
    return make("Advent", `Advent · Week ${w}`, sunday ? `${ordinal(w)} Sunday of Advent` : `${wd} of the ${ordinal(w)} Week of Advent`,
      sunday && w === 3 ? "rose" : "violet", late ? NOTES.lateAdvent : NOTES.advent);
  }
  if (t >= ash && t < E) {
    if (t === ash) return make("Lent", "Lent", "Ash Wednesday", "violet", NOTES.ashDays);
    if (t < ash + 4 * DAY) return make("Lent", "Lent", `${wd} after Ash Wednesday`, "violet", NOTES.ashDays);
    if (t === E - 7 * DAY) return make("Lent", "Holy Week", "Palm Sunday", "red", NOTES.holyWeek);
    if (t < E - 3 * DAY && t > E - 7 * DAY) return make("Lent", "Holy Week", `${wd} of Holy Week`, "violet", NOTES.holyWeek);
    if (t >= E - 3 * DAY) {
      const k = (E - t) / DAY;
      return make("Triduum", "The Sacred Triduum", k === 3 ? "Holy Thursday" : k === 2 ? "Good Friday" : "Holy Saturday", k === 2 ? "red" : "white", NOTES.triduum);
    }
    const w = weekFrom(ash + 4 * DAY);
    return make("Lent", `Lent · Week ${w}`, sunday ? `${ordinal(w)} Sunday of Lent` : `${wd} of the ${ordinal(w)} Week of Lent`,
      sunday && w === 4 ? "rose" : "violet", NOTES.lent);
  }
  if (t >= E && t <= pentecost) {
    if (t === pentecost) return make("Easter", "Easter season", "Pentecost Sunday", "red", NOTES.easter);
    if (t < E + 7 * DAY) return make("Easter", "Octave of Easter", t === E ? "Easter Sunday" : `${wd} in the Octave of Easter`, "white", NOTES.octaveEaster);
    const w = weekFrom(E);
    return make("Easter", `Easter season · Week ${w}`, sunday ? `${ordinal(w)} Sunday of Easter` : `${wd} of the ${ordinal(w)} Week of Easter`, "white", NOTES.easter);
  }
  // Ordinary Time: counted from the Baptism of the Lord, then, after Pentecost, back
  // from the Thirty-Fourth Week, which is the last before Advent.
  const w = t < ash ? weekFrom(sundayOf(baptism)) : 34 - Math.round((advent - 7 * DAY - sundayOf(t)) / (7 * DAY));
  return make("Ordinary Time", `Ordinary Time · Week ${w}`, sunday ? `${ordinal(w)} Sunday in Ordinary Time` : `${wd} of the ${ordinal(w)} Week in Ordinary Time`, "green", NOTES.ordinary);
}

/** From Easter Sunday to Pentecost the Regina Caeli is prayed in place of the Angelus. */
export function reginaCaeliDay(date: Date): boolean {
  const t = utc(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
  const E = easter(date.getUTCFullYear());
  return t >= E && t <= E + 49 * DAY;
}

/**
 * What the Church asks of Catholics in the United States that day, in a line or two:
 * Sunday and holy day Mass, fasting, and days without meat. Empty on most weekdays.
 */
export function dayRules(date: Date, rank: string): string[] {
  const y = date.getUTCFullYear(), m = date.getUTCMonth() + 1, d = date.getUTCDate();
  const t = utc(y, m, d), wd = dow(t);
  const E = easter(y), ash = E - 46 * DAY;
  const FAST = "Fast, and no meat today. Fasting is for ages 18 to 59, and going without meat is for 14 and older.";
  const out: string[] = [];

  if (t === E - 2 * DAY) return ["No Mass is celebrated anywhere today.", FAST];
  if (t === E - 3 * DAY) out.push("The Mass of the Lord’s Supper is this evening.");
  if (t === E - DAY) out.push("No Mass until the Easter Vigil tonight.");
  if (t === ash) out.push(FAST);
  if (wd === 5 && t > ash && t < E) {
    out.push(rank === "solemnity" ? "A Friday of Lent, but today is a solemnity, so meat is allowed." : "No meat today: it is a Friday of Lent.");
  }
  // On a Saturday or Monday these three are still kept, but Mass is not an obligation.
  const floating = (m === 1 && d === 1) || (m === 8 && d === 15) || (m === 11 && d === 1);
  if (wd === 0) out.push("Sunday: Mass is an obligation.");
  else if ((m === 12 && (d === 8 || d === 25)) || (floating && wd !== 6 && wd !== 1)) out.push("Holy day of obligation: Catholics go to Mass today.");
  else if (floating) out.push("Not a day of obligation this year, because it falls on a Saturday or a Monday.");
  if (t === E + 39 * DAY) {
    out.push("In the provinces of Boston, Hartford, New York, Omaha and Philadelphia today is the Ascension, a holy day of obligation. Everywhere else in the United States it is kept on Sunday.");
  }
  return out;
}
