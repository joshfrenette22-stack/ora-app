// The Saints page for a day (server-side only: it needs the calendar and the lives).

import type { SaintDay } from "./dayTypes";
import { churchDay, fullCite } from "./calendar";
import { massDay } from "./massReadings";
import { saintEntry, shortName } from "./saintLives";

/** The day with the life of everyone kept, or who may be remembered, on it. */
export async function saintOfDay(date: Date): Promise<SaintDay> {
  const day = await churchDay(date);
  const entries = (day.feast ? [day.feast] : day.optional).flatMap((name) => saintEntry(name) ?? []);
  const stored = massDay(day.date);
  const mass = stored?.masses.find((m) => m.key === stored.main) ?? stored?.masses[0];
  return {
    ...day,
    // On a day without a feast of its own, the saints who may be remembered lead.
    name: !day.feast && day.optional.length ? shortName(day.optional[0]) : day.name,
    optional: day.optional.map(shortName),
    entries,
    gospel: mass ? fullCite(mass.gospel) : null,
  };
}
