import { BeadPrayer } from "@/components/BeadPrayer";
import { DIVINE_MERCY_STEPS } from "@/data/divineMercy";

export default function DivineMercyPage() {
  return (
    <BeadPrayer
      steps={DIVINE_MERCY_STEPS}
      storageKey="divine-mercy"
      name="the Divine Mercy Chaplet"
      about="Given through Saint Faustina and prayed on rosary beads, often at three o’clock, the hour Jesus died."
      art="devotion-divine-mercy"
    />
  );
}
