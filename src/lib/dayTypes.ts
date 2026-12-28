// The shapes the day's information travels in, from the server to the pages.

import type { LitColor } from "./liturgical";

export type Rank = "solemnity" | "feast" | "memorial" | "sunday" | "feria";

/** One saint or feast, with its written life. */
export interface SaintEntry {
  name: string;
  /** Such as "Bishop and Doctor of the Church". */
  role: string;
  dates: string;
  /** One sentence saying who this was. */
  line: string;
  life: string;
  patron: string;
  verse: { text: string; cite: string } | null;
  /** One sentence for today's prayer. */
  pray: string;
  sources: { title: string; url: string }[];
}

/** What the Church keeps on a day. */
export interface ChurchDay {
  /** YYYY-MM-DD */
  date: string;
  /** The feast's everyday name, or the plain name of the weekday. */
  name: string;
  /** The feast's name as the calendar prints it; null on a plain Sunday or weekday. */
  feast: string | null;
  rank: Rank;
  /** "Feast", "Sunday", "Holy Week", "Optional memorial"… */
  rankLabel: string;
  color: LitColor;
  season: string;
  label: string;
  /** Saints who may be remembered on a day without a feast. */
  optional: string[];
  /** Mass obligation, fasting, days without meat. */
  rules: string[];
  /** A sentence or two about this part of the Church year. */
  note: string;
}

export interface SaintDay extends ChurchDay {
  entries: SaintEntry[];
  gospel: string | null;
}

export interface CalendarDay extends ChurchDay {
  readings: { label: string; cite: string }[];
}
