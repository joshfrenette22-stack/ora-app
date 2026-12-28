import { BeadPrayer } from "@/components/BeadPrayer";
import { HOLY_FACE_STEPS } from "@/data/holyFace";

export default function HolyFacePage() {
  return (
    <BeadPrayer
      steps={HOLY_FACE_STEPS}
      storageKey="holy-face"
      name="the Chaplet of the Holy Face"
      about="In honor of the five senses of Our Lord and the years of his life, in reparation for blasphemy and in defense of his Church."
      art="section-devotions"
    />
  );
}
