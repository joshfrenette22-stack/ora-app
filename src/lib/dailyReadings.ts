// Daily Mass readings (server-side only).
//
// Which passages are read each day is stored in src/data/lectionary.json as
// references only. The text is always rendered from the bundled Douay–Rheims.
// Nothing is looked up on another site. A day outside the stored dates, or one
// with a passage the Douay–Rheims can't render, gets the sample readings.

import { readingsForDate, type DailyReadings, type Reading } from "./readings";
import { renderPassage } from "./dra";
import { storedReadings } from "./massReadings";

const GENERIC_REFLECT = {
  first: "What word or phrase in this reading stays with you? Sit with it before God.",
  psalm: "Pray the refrain slowly. What does it ask you to trust today?",
  second: "How does the apostle's exhortation meet a struggle you carry right now?",
  gospel: "Where is Christ calling you to follow him more closely today?",
};

const SECTIONS = ["first", "psalm", "second", "gospel"] as const;

export const READINGS_SOURCE = "Douay–Rheims (public domain) · the day's passages follow the Lectionary for Mass.";

/** Fill each reading with its Douay–Rheims text, or return null when a passage can't be rendered. */
function renderReadings(readings: DailyReadings): DailyReadings | null {
  const all = readings.parts
    ? readings.parts.map((p) => p.reading)
    : SECTIONS.map((key) => readings[key]).filter((r): r is Reading => !!r);

  for (const r of all) {
    const { refrainVerse, refrainCite } = r;
    delete r.refrainVerse;
    delete r.refrainCite;
    const t = r.cite ? renderPassage(r.cite) : null;
    if (!t) return null;
    r.body = t.text;
    r.paras = t.paras;
    const from = refrainCite ?? (refrainVerse && t.book && t.chapter ? `${t.book} ${t.chapter}:${refrainVerse}` : null);
    r.refrain = from ? renderPassage(from)?.text ?? undefined : undefined;
  }

  readings.source = READINGS_SOURCE;
  return readings;
}

/** The day's readings: the stored Lectionary, else the samples. `mass` picks one Mass on days that have several. */
export async function getDailyReadings(date: Date, mass?: string | null): Promise<DailyReadings> {
  const stored = storedReadings(date.toISOString().slice(0, 10), mass);
  if (!stored) return readingsForDate(date);
  const { second, ...reflect } = GENERIC_REFLECT;
  return renderReadings({
    ...stored,
    source: "",
    reflect: { ...reflect, ...(stored.second ? { second } : {}) },
  }) ?? readingsForDate(date);
}
