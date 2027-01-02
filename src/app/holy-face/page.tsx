"use client";

import { BeadPrayer } from "@/components/BeadPrayer";
import { HOLY_FACE_STEPS } from "@/data/holyFace";

export default function HolyFacePage() {
  return (
    <BeadPrayer
      steps={HOLY_FACE_STEPS}
      storageKey="holy-face"
      name="the Chaplet of the Holy Face"
      short="the Chaplet"
      plate={{ name: "hands", width: 230, height: 230, caption: "Bead by bead, in reparation" }}
      about="In honor of the five senses of Our Lord and the years of his life, in reparation for blasphemy and in defense of his Church."
      art="section-devotions"
      listTitle="The Holy Face"
      head={(s) => ["The Holy Face", s.heading ?? s.part]}
      label={(s) => s.title.replace(/^Small bead/, "Bead")}
      picture={() => ({ name: "holyface", width: 176, height: 222, caption: "The Holy Face of Jesus" })}
    />
  );
}
