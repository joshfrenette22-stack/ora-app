// The shape of one hour of the Liturgy of the Hours, as the server sends it and the
// Hours page draws it. Kept apart from hours.ts, which brings the whole Bible with it.

export const HOUR_KEYS = {
  "Office of Readings": "readings",
  Lauds: "morning",
  Terce: "midmorning",
  Sext: "midday",
  None: "midafternoon",
  Vespers: "evening",
  Compline: "night",
} as const;

export type HourKey = (typeof HOUR_KEYS)[keyof typeof HOUR_KEYS];

export type BlockStyle =
  /** Sung or said before and after a psalm. */
  | "antiphon"
  /** Psalms, canticles, and hymns: every line break is kept. */
  | "verse"
  | "prose"
  /** What the leader says, and what everyone answers. */
  | "lead"
  | "answer";

export interface HourBlock {
  style: BlockStyle;
  text: string;
  /** Shown, but left out when the hour is read aloud. */
  silent?: true;
}

export interface HourPart {
  label: string;
  /** Where the text comes from: "Psalm 119:1-8", "Saint Augustine · Sermon 34". */
  ref?: string;
  /** How this text differs from the official book, when it does. */
  note?: string;
  blocks: HourBlock[];
}

export interface HourOfDay {
  date: string;
  hour: HourKey;
  /** "Evening Prayer I" on the eve of a Sunday or solemnity. */
  title: string;
  /** The day being kept: "Saint Agnes", "Tuesday of the First Week of Advent". */
  name: string;
  /** "Feast", "Sunday", "Holy Week"… Missing on an ordinary weekday. */
  rank?: string;
  color: string;
  /** Where the day falls in the year: "Advent · Week 2". */
  label: string;
  psalterWeek: number;
  /** Memorials that may be kept in place of the weekday. */
  optional: string[];
  /** Something to know before praying this hour today. */
  note?: string;
  parts: HourPart[];
  /** Psalm 95, said before the first hour of the day. Morning hours only. */
  invitatory?: HourPart[];
}
