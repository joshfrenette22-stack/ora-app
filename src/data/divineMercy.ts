// The Chaplet of Divine Mercy, prayed on ordinary rosary beads: the Our Father, the
// Hail Mary and the Creed; five decades of one large bead and ten small ones; and the
// closing prayer three times. The order is the one the shrine gives (thedivinemercy.org).
// Its optional opening and closing prayers are left out.

import { ROSARY_PRAYERS } from "./content";
import type { BeadStep } from "@/lib/beads";
import { beadStep } from "@/lib/beads";

const ETERNAL_FATHER = "Eternal Father, I offer thee the Body and Blood, Soul and Divinity of thy dearly beloved Son, our Lord Jesus Christ, in atonement for our sins and those of the whole world.";
const PASSION = "For the sake of his sorrowful Passion, have mercy on us and on the whole world.";
const HOLY_GOD = "Holy God, Holy Mighty One, Holy Immortal One, have mercy on us and on the whole world.";
const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth"];

export const DIVINE_MERCY_STEPS: BeadStep[] = [
  beadStep("Opening prayers", "The Sign of the Cross", ROSARY_PRAYERS.signCross),
  beadStep("Opening prayers", "Our Father", ROSARY_PRAYERS.our),
  beadStep("Opening prayers", "Hail Mary", ROSARY_PRAYERS.hail),
  beadStep("Opening prayers", "The Apostles’ Creed", ROSARY_PRAYERS.creed),
  ...ORDINALS.flatMap((nth, i) => [
    beadStep(`Decade ${i + 1} of 5`, "Large bead", ETERNAL_FATHER, { large: true, announce: `The ${nth} Decade.` }),
    ...Array.from({ length: 10 }, (_, n) => beadStep(`Decade ${i + 1} of 5`, `Bead ${n + 1} of 10`, PASSION)),
  ]),
  ...[1, 2, 3].map((n) => beadStep("Closing prayer", `${n} of 3`, HOLY_GOD)),
  beadStep("Closing prayer", "To end", "Jesus, I trust in you."),
];
