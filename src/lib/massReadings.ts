// Which readings each Mass uses, day by day (src/data/lectionary.json).
//
// The file holds references only, never scripture text: the Lectionary's wording is
// © Confraternity of Christian Doctrine, but which passages are read on which day is
// a fact. Days, ranks, colors and readings follow the USCCB liturgical calendars for
// 2027 and 2028; psalm verses and refrains follow the USCCB daily readings pages.
//
// Covered: November 29, 2026 (First Sunday of Advent) to December 31, 2027.
// scripts/check-lectionary.mjs checks that no day is missing and that every
// reference opens real text.

import lectionary from "@/data/lectionary.json";
import { frameFor, type Section } from "./lectionary";
import type { LitColor } from "./liturgical";
import type { DailyReadings, MassPart, Reading } from "./readings";
import type { Rank } from "./saints";

interface StoredMass {
  /** Set when the day has more than one Mass to choose from. */
  key?: string;
  label?: string;
  /** Number in the Lectionary for Mass. */
  lectionary: string;
  first?: string;
  psalm?: string;
  /** The verse(s) the people's refrain is taken from. Some refrains have none. */
  refrain?: string;
  second?: string;
  gospel: string;
  /** The Easter Vigil's long run of readings, each followed by its psalm. */
  sequence?: { tab: string; cite: string; psalm: string; refrain?: string }[];
}

export interface MassDay {
  rank: "solemnity" | "feast" | "memorial" | "sunday" | "feria";
  color: LitColor;
  name?: string;
  /** Memorials that may be kept instead of the weekday. */
  optional?: string[];
  /** Corrections to what romcal says about the day (see calendar.ts). */
  calendar?: { name: string; rank?: Rank };
  /** Key of the Mass to show first, when it isn't the first one listed. */
  main?: string;
  masses: StoredMass[];
}

const DAYS = lectionary as unknown as Record<string, MassDay>;

export function massDay(iso: string): MassDay | undefined {
  return DAYS[iso];
}

const TITLES: Record<Section, string> = {
  first: "First Reading",
  psalm: "Responsorial Psalm",
  second: "Second Reading",
  gospel: "Gospel",
};

/** A reading with its reference and frame; the text is filled in by usccb.ts. */
function blank(section: Section, cite: string, refrainCite?: string, title = TITLES[section]): Reading {
  return { label: title, cite, title, body: "", ...frameFor(cite, section), ...(refrainCite ? { refrainCite } : {}) };
}

/** The Easter Vigil in order: seven readings and psalms, the Epistle, and the Gospel. */
function vigilParts(mass: StoredMass): MassPart[] | undefined {
  if (!mass.sequence) return undefined;
  const parts = mass.sequence.flatMap(({ tab, cite, psalm, refrain }, i): MassPart[] => [
    { id: `reading-${i}`, tab, section: i === mass.sequence!.length - 1 ? "second" : "first", reading: blank("first", cite, undefined, tab) },
    { id: `psalm-${i}`, tab: "Psalm", section: "psalm", reading: blank("psalm", psalm, refrain) },
  ]);
  return [...parts, { id: "gospel", tab: "Gospel", section: "gospel", reading: blank("gospel", mass.gospel) }];
}

/**
 * The stored readings for a day, or null outside the covered range. `key` picks one
 * of the day's Masses ("vigil", "night"…); an unknown key gives the day's main Mass.
 */
export function storedReadings(iso: string, key?: string | null): Omit<DailyReadings, "reflect" | "source"> | null {
  const day = DAYS[iso];
  if (!day) return null;
  const mass =
    day.masses.find((m) => key && m.key === key) ?? day.masses.find((m) => m.key === day.main) ?? day.masses[0];

  const parts = vigilParts(mass);
  const of = (section: Section) => parts?.find((p) => p.section === section)?.reading;
  const second = mass.second ? blank("second", mass.second) : of("second");
  return {
    date: iso,
    representative: false,
    first: of("first") ?? blank("first", mass.first!),
    psalm: of("psalm") ?? blank("psalm", mass.psalm!, mass.refrain),
    ...(second ? { second } : {}),
    gospel: of("gospel") ?? blank("gospel", mass.gospel),
    ...(parts ? { parts } : {}),
    ...(day.masses.length > 1
      ? { mass: mass.key, masses: day.masses.map((m) => ({ key: m.key!, label: m.label! })) }
      : {}),
  };
}
