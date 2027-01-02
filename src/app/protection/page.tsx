"use client";

import { useMemo } from "react";
import { Plate } from "@/components/Missal";
import { useNarration, useRegisterNarration, type NarrationSegment } from "@/components/PrayerPlayer";
import { PROTECTION, protBlockSpeech } from "@/data/protection";
import { markPrayed } from "@/lib/journey";
import { Page, PrayerBlocks, Tools } from "../devotions/parts";
import { PARA_REST } from "@/lib/narration";

const TITLE = "Prayers for Protection";

/** Common prayers of the Church for protection, said one after another. */
export default function ProtectionPage() {
  const segments = useMemo<NarrationSegment[]>(() => {
    const segs: NarrationSegment[] = [];
    PROTECTION.forEach((b, i) => {
      const text = protBlockSpeech(b);
      if (text) segs.push({ id: `prot-${i}`, label: TITLE, text, rest: PARA_REST });
    });
    return segs;
  }, []);

  const narration = useNarration({ segments, onComplete: () => markPrayed("devotion"), storageKey: "protection" });
  useRegisterNarration(narration, TITLE, false, "devotion-st-michael");

  return (
    <Page>
      <figure style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <Plate name="michael" width={170} height={236} alt="Engraving of Saint Michael the Archangel with sword and shield, the dragon underfoot" />
        <figcaption className="rub" style={{ fontSize: 17, textAlign: "center" }}>Defend us in battle</figcaption>
      </figure>
      <h1 className="h1" style={{ textAlign: "center", fontSize: 33 }}>{TITLE}</h1>
      <p style={{ textAlign: "center" }}>
        Old prayers of the Church against evil: to Saint Michael and the Guardian Angel, Psalm 90, a prayer to Our Lady, and the Litany of Humility.
      </p>

      <Tools narration={narration} label="Pray aloud" />
      <PrayerBlocks blocks={PROTECTION} narration={narration} />
    </Page>
  );
}
