// The Saints page for a day (server-side only: it needs the calendar and the lives).

import type { SaintDay } from "./dayTypes";
import { churchDay, fullCite } from "./calendar";
import { dayLife } from "./dayLives";
import { massDay } from "./massReadings";
import { saintEntry, shortName } from "./saintLives";

/** The day with the life of everyone kept, or who may be remembered, on it. */
export async function saintOfDay(date: Date): Promise<SaintDay> {
  const day = await churchDay(date);
  const kept = (day.feast ? [day.feast] : day.optional).flatMap((name) => saintEntry(name) ?? []);
  // A day when the calendar names no one has a saint of that date, or a note on its Gospel.
  const written = kept.length ? null : dayLife(day.date, day.name);
  const saint = written?.kind === "saint" ? written.entry : null;
  const stored = massDay(day.date);
  const mass = stored?.masses.find((m) => m.key === stored.main) ?? stored?.masses[0];
  return {
    ...day,
    // On a day without a feast of its own, the saints who may be remembered lead.
    name: saint ? saint.name : !day.feast && day.optional.length ? shortName(day.optional[0]) : day.name,
    rankLabel: saint ? "Saint of the day" : day.rankLabel,
    optional: day.optional.map(shortName),
    entries: written ? [written.entry] : kept,
    gospel: mass ? fullCite(mass.gospel) : null,
  };
}
