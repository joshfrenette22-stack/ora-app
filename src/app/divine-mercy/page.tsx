"use client";

import { BeadPrayer } from "@/components/BeadPrayer";
import { DIVINE_MERCY_STEPS } from "@/data/divineMercy";

/** Where the answering half of each prayer begins. */
const ANSWERS = ["have mercy on us and on all the world.", "in propitiation for our sins", "Holy Mary, Mother of God", "Give us this day"];

export default function DivineMercyPage() {
  return (
    <BeadPrayer
      steps={DIVINE_MERCY_STEPS}
      storageKey="divine-mercy"
      name="the Divine Mercy Chaplet"
      short="the Chaplet"
      plate={{ name: "mercy", width: 176, height: 283, caption: "At three o’clock, the hour of mercy" }}
      about="Given through Saint Faustina and prayed on rosary beads, often at three o’clock, the hour Jesus died."
      art="devotion-divine-mercy"
      answers={ANSWERS}
      listTitle="Divine Mercy"
      head={(s) => ["Divine Mercy", s.part]}
    />
  );
}
