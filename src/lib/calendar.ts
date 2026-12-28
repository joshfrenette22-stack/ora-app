// What the Church keeps on each day (server-side only).
//
// From November 29, 2026 to December 31, 2027 every name, rank and color comes from
// the U.S. bishops' calendar, in src/data/lectionary.json. Outside those dates romcal
// supplies the feasts. The season, the week and the days of fasting are worked out in
// churchYear.ts for any year.
//
// romcal is heavy (it computes a whole year and pulls in moment), so it is loaded only
// when a day outside the stored range is asked for, and never in the browser.

import type { LitColor } from "./liturgical";
import type { CalendarDay, ChurchDay, Rank } from "./dayTypes";
import { churchYearDay, dayRules } from "./churchYear";
import { massDay } from "./massReadings";
import { shortName } from "./saintLives";
import { bookName } from "./dra";

interface RomcalDay {
  moment: string;
  type: string;
  name: string;
  data?: { meta?: { liturgicalColor?: { key?: string } } };
}

const COLOR: Record<string, LitColor> = {
  GREEN: "green", RED: "red", WHITE: "white",
  VIOLET: "violet", PURPLE: "violet", ROSE: "rose",
  GOLD: "gold", BLACK: "violet",
};

// Cache the full-year computation (one promise per year).
const yearCache = new Map<number, Promise<Map<string, RomcalDay>>>();
function romcalYear(year: number) {
  let p = yearCache.get(year);
  if (!p) {
    p = import("romcal").then(async ({ default: Romcal }) => {
      const days = (await Romcal.calendarFor({ year, country: "unitedStates", locale: "en" })) as RomcalDay[];
      return new Map(days.map((d) => [String(d.moment).slice(0, 10), d]));
    });
    p.catch(() => yearCache.delete(year));
    yearCache.set(year, p);
  }
  return p;
}

interface Celebration { rank: Rank; name?: string; color?: LitColor; optional: string[] }

async function celebration(iso: string, date: Date): Promise<Celebration> {
  const day = massDay(iso);
  if (day) return { rank: day.rank, name: day.name, color: day.color, optional: day.optional ?? [] };

  const entry = (await romcalYear(date.getUTCFullYear()).catch(() => null))?.get(iso);
  if (!entry) return { rank: "feria", optional: [] };
  // Several optional memorials on one day arrive as one name: "A/B".
  if (entry.type === "OPT_MEMORIAL") return { rank: "feria", optional: entry.name.split("/") };
  const rank = ({ SOLEMNITY: "solemnity", FEAST: "feast", MEMORIAL: "memorial" } as Record<string, Rank>)[entry.type];
  if (!rank) return { rank: date.getUTCDay() === 0 ? "sunday" : "feria", optional: [] };
  return { rank, name: entry.name, color: COLOR[entry.data?.meta?.liturgicalColor?.key ?? ""], optional: [] };
}

function rankLabel(rank: Rank, label: string, name: string | undefined, optional: number): string {
  if (/^(Holy Week|The Sacred Triduum|Octave of Easter)$/.test(label)) return label;
  if (rank === "sunday") return "Sunday";
  if (rank !== "feria") return rank[0].toUpperCase() + rank.slice(1);
  if (name) return label.startsWith("Lent") ? "Start of Lent" : "Special day";
  return optional ? "You may remember" : "No saint’s feast today";
}

/** Everything about a day except its readings and lives. */
export async function churchDay(date: Date): Promise<ChurchDay> {
  const iso = date.toISOString().slice(0, 10);
  const year = churchYearDay(date);
  const c = await celebration(iso, date);
  // A Sunday or a day in the Easter octave is known by its place in the year; a feast
  // that falls on it, such as the Ascension, by its own name.
  const feast = !c.name || c.rank === "sunday" || /Octave of Easter/.test(c.name) ? null : c.name;
  const name = feast ? shortName(feast) : /Divine Mercy/.test(c.name ?? "") ? "Divine Mercy Sunday" : year.dayName;
  return {
    date: iso,
    name,
    feast,
    rank: c.rank,
    rankLabel: rankLabel(c.rank, year.label, c.name, c.optional.length),
    color: c.color ?? year.color,
    season: year.season,
    label: year.label,
    optional: c.optional,
    rules: dayRules(date, c.rank),
    note: year.note,
  };
}

/** "Is 11:1-10" → "Isaiah 11:1-10". */
export function fullCite(cite: string): string {
  const m = cite.match(/^((?:[1-4] )?[A-Za-z]+) (.+)$/);
  return m ? `${bookName(m[1]) ?? m[1]} ${m[2]}` : cite;
}

const utc = (y: number, m: number, d: number) => new Date(Date.UTC(y, m - 1, d));

/** Every day of a month, in order, with the references of the day's main Mass. */
export async function monthDays(year: number, month: number): Promise<CalendarDay[]> {
  const count = utc(year, month + 1, 0).getUTCDate();
  return Promise.all(Array.from({ length: count }, async (_, i) => {
    const day = await churchDay(utc(year, month, i + 1));
    const stored = massDay(day.date);
    const mass = stored?.masses.find((m) => m.key === stored.main) ?? stored?.masses[0];
    const readings = !mass ? [] : [
      mass.sequence ? { label: "First readings", cite: `The ${mass.sequence.length} readings of the Easter Vigil` } : mass.first && { label: "First reading", cite: fullCite(mass.first) },
      mass.psalm && { label: "Psalm", cite: fullCite(mass.psalm) },
      mass.second && { label: "Second reading", cite: fullCite(mass.second) },
      { label: "Gospel", cite: fullCite(mass.gospel) },
    ].filter((r) => !!r);
    return { ...day, optional: day.optional.map(shortName), readings };
  }));
}

/** The next solemnities, feasts and days of fasting from a day on, soonest first. */
export async function upcomingDays(from: Date, count: number): Promise<ChurchDay[]> {
  const out: ChurchDay[] = [];
  for (let i = 1; i <= 100 && out.length < count; i++) {
    const day = await churchDay(new Date(from.getTime() + i * 86_400_000));
    const big = day.rank === "solemnity" || day.rank === "feast" || /^(Ash Wednesday|Palm Sunday|Holy Thursday|Good Friday|Holy Saturday)$/.test(day.name);
    if (big && !/Octave/.test(day.name)) out.push(day);
  }
  return out;
}
