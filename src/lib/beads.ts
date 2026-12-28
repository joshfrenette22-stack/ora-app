// A prayer said on beads, as an ordered list of screens. Shared by the page that shows
// it (components/BeadPrayer.tsx) and the server, which recognises its words (oraText.ts).

import { countWords } from "./words";

export interface BeadLine {
  /** Who says it: "℣." or "℟.". Shown, not spoken. */
  a?: string;
  text: string;
}

export interface BeadStep {
  /** Steps of one group sit next to each other and share one row of beads. */
  group: string;
  /** The part of the prayer, such as "Decade 2 of 5". */
  part: string;
  /** What this part is called, when it has a name of its own ("The Annunciation"). */
  heading?: string;
  /** A short word under the heading: the mystery itself, or what to do now. */
  note?: string;
  /** Which bead or prayer this is. */
  title: string;
  lines: BeadLine[];
  /** Read aloud: an announcement when there is one, then the lines. */
  speech: string;
  /** Words spoken before the lines begin, for the follow-along highlight. */
  speechOffset: number;
  large: boolean;
}

export function beadStep(part: string, title: string, prayer: string | BeadLine[], { group = part, heading, note, large = false, announce = "" }: {
  group?: string; heading?: string; note?: string; large?: boolean; announce?: string;
} = {}): BeadStep {
  const lines = typeof prayer === "string" ? [{ text: prayer }] : prayer;
  return {
    group, part, heading, note, title, lines, large,
    speech: [announce, ...lines.map((l) => l.text)].filter(Boolean).join(" "),
    speechOffset: countWords(announce),
  };
}
