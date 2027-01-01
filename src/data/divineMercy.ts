// The Chaplet of Divine Mercy, prayed on ordinary rosary beads: the Our Father, the
// Hail Mary and the Creed; five decades of one large bead and ten small ones; and the
// closing prayer three times. The order is the one the shrine gives (thedivinemercy.org).
// Its optional opening and closing prayers are left out.
//
// The words of the chaplet are translated for this app from the Polish of Saint Faustina:
//   "Ojcze Przedwieczny, ofiaruję Ci Ciało i Krew, Duszę i Bóstwo najmilszego Syna Twojego,
//    a Pana naszego Jezusa Chrystusa, na przebłaganie za grzechy nasze i całego świata."
//   "Dla Jego bolesnej męki miej miłosierdzie dla nas i całego świata."
//   "Święty Boże, Święty Mocny, Święty Nieśmiertelny, zmiłuj się nad nami i nad całym światem."
//   "Jezu, ufam Tobie."
// They are not taken from the English edition of the Diary.

import { ROSARY_PRAYERS } from "./content";
import { beadStep, type BeadStep } from "@/lib/beads";

const ETERNAL_FATHER = "Eternal Father, I offer thee the Body and Blood, the Soul and Godhead of thy most beloved Son, our Lord Jesus Christ, in propitiation for our sins and for those of all the world.";
const PASSION = "For the sake of his painful Passion, have mercy on us and on all the world.";
const HOLY_GOD = "Holy God, Holy Strong One, Holy Immortal One, have mercy on us and on all the world.";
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
  beadStep("Closing prayer", "To end", "Jesus, I trust in thee."),
];
