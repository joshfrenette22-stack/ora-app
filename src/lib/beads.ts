// A prayer said on beads, as an ordered list of screens. Shared by the page that shows
// it (components/BeadPrayer.tsx) and the server, which recognises its words (oraText.ts).

import { countWords } from "./words";

export interface BeadStep {
  /** The part of the prayer, such as "Decade 2 of 5". Its steps share one row of beads. */
  group: string;
  /** Which bead or prayer this is. */
  title: string;
  prayer: string;
  /** Read aloud: an announcement when there is one, then the prayer. */
  speech: string;
  /** Words spoken before the prayer begins, for the follow-along highlight. */
  speechOffset: number;
  large: boolean;
}

export function beadStep(group: string, title: string, prayer: string, { large = false, announce = "" } = {}): BeadStep {
  return {
    group, title, prayer, large,
    speech: announce ? `${announce} ${prayer}` : prayer,
    speechOffset: announce ? countWords(announce) : 0,
  };
}
