"use client";

import { useEffect, useMemo, useState } from "react";
import { Plate } from "@/components/Missal";
import { useNarration, useRegisterNarration, type NarrationSegment } from "@/components/PrayerPlayer";
import {
  AUXILIUM_DAILY,
  AUXILIUM_CONCLUDING,
  auxiliumProperForDay,
  auxBlockSpeech,
  type AuxBlock,
} from "@/data/auxilium";
import { markPrayed } from "@/lib/journey";
import { Page, PrayerBlocks, Tools } from "../devotions/parts";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// The day's summary as the end of a sentence: "Thursday's proper: for deliverance, …"
const said = (summary: string) => `${summary.charAt(0).toLowerCase()}${summary.slice(1).replace(/ & /g, " and ")}.`;

const isSpoken = (b: AuxBlock) => auxBlockSpeech(b) !== null;

export default function AuxiliumPage() {
  // Default to today's proper, resolved on the client to avoid a hydration
  // mismatch (the server has no fixed weekday).
  const [day, setDay] = useState(0);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDay(new Date().getDay());
  }, []);

  const proper = auxiliumProperForDay(day);

  // Everyday prayers → today's proper → the concluding prayer.
  const blocks = useMemo<AuxBlock[]>(
    () => [...AUXILIUM_DAILY, ...proper.blocks, ...AUXILIUM_CONCLUDING],
    [proper],
  );

  const segments = useMemo<NarrationSegment[]>(() => {
    const segs: NarrationSegment[] = [];
    blocks.forEach((b, i) => {
      const text = auxBlockSpeech(b);
      if (text) segs.push({ id: `aux-${i}`, label: "Auxilium Christianorum", text });
    });
    return segs;
  }, [blocks]);

  const narration = useNarration({ segments, onComplete: () => markPrayed("devotion"), storageKey: `auxilium:${day}` });
  useRegisterNarration(narration, "Pray the Auxilium Christianorum", false, "devotion-st-michael");

  return (
    <Page>
      <figure style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <Plate name="michael" width={170} height={236} alt="Engraving of Saint Michael the Archangel with sword and shield, the dragon underfoot" />
        <figcaption className="rub" style={{ fontSize: 17, textAlign: "center" }}>Help of Christians · daily prayers</figcaption>
      </figure>
      <h1 className="h1" style={{ textAlign: "center", fontSize: 33 }}>Auxilium Christianorum</h1>
      <p style={{ textAlign: "center" }}>
        A daily rule of prayer for spiritual protection, said in full each day, with a proper prayer for every day of the week.
      </p>

      {/* The day of the week: today's is chosen to begin with. */}
      <div role="group" aria-label="Day of the week" style={{ display: "flex", justifyContent: "space-between", borderBottom: "1px solid var(--edge)" }}>
        {DAYS.map((name, i) => {
          const on = i === day;
          return (
            <button key={name} className={`tab sc${on ? " on" : ""}`} aria-pressed={on} aria-label={name}
              onClick={() => { setDay(i); narration.reset(0); }}
              style={{ fontSize: 18, marginBottom: -1, padding: "0 5px", minWidth: 44, justifyContent: "center" }}>
              {name.slice(0, 3)}
            </button>
          );
        })}
      </div>
      <p className="rub" style={{ marginTop: -8 }}>{proper.day}&rsquo;s proper: {said(proper.summary)}</p>

      <Tools narration={narration} label="Pray aloud" />
      <PrayerBlocks blocks={blocks} narration={narration} spoken={isSpoken} />

      <p className="soft" style={{ fontStyle: "italic", fontSize: 16, textAlign: "center" }}>Confraternity of the Auxilium Christianorum</p>
    </Page>
  );
}
