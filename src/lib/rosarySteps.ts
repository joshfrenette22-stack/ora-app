// The Rosary as an ordered list of screens. Shared by the Rosary page and by the
// server, which uses it to recognise the words Ora reads aloud (src/lib/oraText.ts).

import { beadStep, type BeadStep } from "./beads";
import { MYSTERY_SETS, ROSARY_PRAYERS as P } from "@/data/content";

export type SetKey = keyof typeof MYSTERY_SETS;
export const SET_KEYS: SetKey[] = ["Joyful", "Luminous", "Sorrowful", "Glorious"];
const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth"];

export interface Mystery { name: string; about: string; fruit: string }

/** The five mysteries of a set. They are stored as "What happens. — Fruit: Humility". */
export function mysteriesOf(set: SetKey): Mystery[] {
  return MYSTERY_SETS[set].map(([name, text]) => {
    const [about, fruit = ""] = text.split(" — Fruit: ");
    return { name, about, fruit };
  });
}

/** One Rosary screen. A decade's beads run 0 = Our Father, 1 to 10 = Hail Marys,
 *  11 = Glory Be, 12 = the Fatima prayer; elsewhere mystery and bead are -1. */
export type RosaryStep = BeadStep & { mystery: number; bead: number };

const plain = (s: BeadStep): RosaryStep => ({ ...s, mystery: -1, bead: -1 });

function decade(set: SetKey, i: number, part: string): RosaryStep[] {
  const { name, about, fruit } = mysteriesOf(set)[i];
  const shared = { group: `mystery-${i}`, heading: name, note: `${about} Fruit: ${fruit}.` };
  return [
    beadStep(part, "Our Father", P.our, { ...shared, large: true, announce: `The ${ORDINALS[i]} ${set} Mystery. ${name}.` }),
    ...Array.from({ length: 10 }, (_, n) => beadStep(part, `Hail Mary ${n + 1} of 10`, P.hail, shared)),
    beadStep(part, "Glory Be", P.glory, { ...shared, large: true }),
    beadStep(part, "Fatima Prayer", P.fatima, shared),
  ].map((s, bead) => ({ ...s, mystery: i, bead }));
}

/** The whole Rosary, or one decade of it between two signs of the cross. */
export function buildSteps(set: SetKey, only: number | null = null): RosaryStep[] {
  if (only !== null) {
    return [
      plain(beadStep("Before the decade", "The Sign of the Cross", P.signCross)),
      ...decade(set, only, "One decade"),
      plain(beadStep("To end", "The Sign of the Cross", P.signCross)),
    ];
  }
  const open = "Opening prayers", close = "Closing prayers";
  return [
    ...[
      beadStep(open, "The Sign of the Cross", P.signCross),
      beadStep(open, "The Offering", P.offering),
      beadStep(open, "Your Intentions", P.intentions, { note: "Take a moment in silence, then go on when you are ready." }),
      beadStep(open, "The Apostles’ Creed", P.creed),
      beadStep(open, "Our Father", P.our, { large: true }),
      ...["Faith", "Hope", "Charity"].map((virtue) =>
        beadStep(open, `Hail Mary for ${virtue.toLowerCase()}`, P.hail, { announce: `For an increase of ${virtue.toLowerCase()}.` })),
      beadStep(open, "Glory Be", P.glory, { large: true }),
    ].map(plain),
    ...ORDINALS.flatMap((_, i) => decade(set, i, `Mystery ${i + 1} of 5`)),
    ...[
      beadStep(close, "Hail, Holy Queen", P.queen),
      beadStep(close, "Let Us Pray", P.closing),
      beadStep(close, "Prayer to St. Michael", P.michael),
    ].map(plain),
  ];
}
