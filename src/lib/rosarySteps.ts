// The Rosary as an ordered list of screens. Shared by the Rosary page and by the
// server, which uses it to recognise the words Ora reads aloud (src/lib/oraText.ts).

import { countWords } from "@/lib/words";
import { MYSTERY_SETS, ROSARY_PRAYERS } from "@/data/content";

export type SetKey = keyof typeof MYSTERY_SETS;
export const SET_KEYS: SetKey[] = ["Joyful", "Sorrowful", "Glorious", "Luminous"];
export const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth"];
export const TOTAL_BEADS = 12; // 0 = Our Father, 1–10 = Hail Marys, 11 = Glory Be

/** One screen of the Rosary — an introductory prayer, a single bead, or a closing
 *  prayer. The whole Rosary is flattened to an ordered list of these so the
 *  introduction flows into the five decades and on into the concluding prayers
 *  (Hail Holy Queen, the closing prayer, the prayer to St. Michael). */
export interface Step {
  phase: "intro" | "mystery" | "closing";
  kicker: string;       // small gold label above the title
  title: string;        // large serif heading
  beadLabel: string;    // gold label above the prayer ("" hides it)
  prayer: string;       // text shown on screen
  speech: string;       // text read aloud (may carry a spoken preamble)
  speechOffset: number; // words spoken before `prayer` begins (for highlight sync)
  mysteryIdx: number;   // -1 for intro/closing, else 0–4
  bead: number;         // -1 for intro/closing, else 0–11
  phaseStep: number;    // index within the intro/closing phase, else -1
  pause?: boolean;      // a moment for the user's own intentions
}

export const INTRO_LEN = 9;
export const CLOSING_LEN = 3;

export function buildSteps(activeSet: SetKey): Step[] {
  const P = ROSARY_PRAYERS;
  const introPrayer = (title: string, prayer: string, phaseStep: number, extra?: Partial<Step>): Step => ({
    phase: "intro", kicker: "Introduction", title, beadLabel: "", prayer, speech: prayer,
    speechOffset: 0, mysteryIdx: -1, bead: -1, phaseStep, ...extra,
  });
  const hailFor = (virtue: string, n: number, phaseStep: number): Step => {
    const preamble = `For an increase of ${virtue.toLowerCase()}.`;
    return {
      phase: "intro", kicker: "Introduction", title: `For an increase of ${virtue}`,
      beadLabel: `Hail Mary · ${n} of 3`, prayer: P.hail, speech: `${preamble} ${P.hail}`,
      speechOffset: countWords(preamble), mysteryIdx: -1, bead: -1, phaseStep,
    };
  };

  const intro: Step[] = [
    introPrayer("The Sign of the Cross", P.signCross, 0),
    introPrayer("The Offering", P.offering, 1),
    introPrayer("Your Intentions", P.intentions, 2, { pause: true }),
    introPrayer("The Apostles’ Creed", P.creed, 3),
    introPrayer("Our Father", P.our, 4),
    hailFor("Faith", 1, 5),
    hailFor("Hope", 2, 6),
    hailFor("Charity", 3, 7),
    introPrayer("Glory Be", P.glory, 8),
  ];

  const mysteries = MYSTERY_SETS[activeSet] as readonly (readonly [string, string])[];
  const decades: Step[] = [];
  mysteries.forEach(([name], mi) => {
    const kicker = `${ORDINALS[mi]} ${activeSet} Mystery`;
    for (let bead = 0; bead < TOTAL_BEADS; bead++) {
      let beadLabel: string, prayer: string, speech: string, speechOffset = 0;
      if (bead === 0) {
        const preamble = `The ${ORDINALS[mi]} ${activeSet} Mystery. ${name}.`;
        beadLabel = "Our Father"; prayer = P.our; speech = `${preamble} ${P.our}`;
        speechOffset = countWords(preamble);
      } else if (bead <= 10) {
        beadLabel = `Hail Mary · ${bead} of 10`; prayer = P.hail; speech = P.hail;
      } else {
        beadLabel = "Glory Be"; prayer = P.glory; speech = `${P.glory} ${P.fatima}`;
      }
      decades.push({ phase: "mystery", kicker, title: name, beadLabel, prayer, speech, speechOffset, mysteryIdx: mi, bead, phaseStep: -1 });
    }
  });

  const closingPrayer = (title: string, beadLabel: string, prayer: string, phaseStep: number): Step => ({
    phase: "closing", kicker: "Closing Prayers", title, beadLabel, prayer, speech: prayer,
    speechOffset: 0, mysteryIdx: -1, bead: -1, phaseStep,
  });
  const closing: Step[] = [
    closingPrayer("Hail, Holy Queen", "Salve Regina", P.queen, 0),
    closingPrayer("Let Us Pray", "", P.closing, 1),
    closingPrayer("Prayer to St. Michael", "", P.michael, 2),
  ];

  return [...intro, ...decades, ...closing];
}
