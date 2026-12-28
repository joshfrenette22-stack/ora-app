"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BeadPrayer } from "@/components/BeadPrayer";
import { RosarySlide } from "@/components/RosarySlide";
import { Segmented } from "@/components/Segmented";
import { LucideIcon } from "@/components/UI";
import { WEEKDAY_SET } from "@/data/content";
import { hasSlides } from "@/data/rosarySlides";
import { rememberRosary, rosaryPlaceKey, unfinishedRosary, type RosaryPick } from "@/lib/rosaryPlace";
import { buildSteps, mysteriesOf, SET_KEYS, type SetKey } from "@/lib/rosarySteps";

const DAYS: Record<SetKey, string> = {
  Joyful: "Mondays and Saturdays", Luminous: "Thursdays",
  Sorrowful: "Tuesdays and Fridays", Glorious: "Wednesdays and Sundays",
};

export default function RosaryPage() {
  // Unknown until the page is on the phone: only the phone knows the day and the place.
  const [pick, setPick] = useState<RosaryPick | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPick(unfinishedRosary() ?? { set: WEEKDAY_SET[new Date().getDay()], only: null });
  }, []);
  const steps = useMemo(() => (pick ? buildSteps(pick.set, pick.only) : []), [pick]);
  if (!pick) return null;

  const { set, only } = pick;
  const today = WEEKDAY_SET[new Date().getDay()] === set;
  return (
    <BeadPrayer
      key={rosaryPlaceKey(pick)}
      steps={steps}
      storageKey={rosaryPlaceKey(pick)}
      name={only === null ? "the Rosary" : "a decade of the Rosary"}
      about={`The ${set} Mysteries${today ? ", as the Church prays them today" : ` are usually prayed on ${DAYS[set]}`}.`}
      art="section-rosary"
      journey="rosary"
      doneHref="/"
      onBegin={() => rememberRosary(pick)}
      picture={(i) => {
        const { mystery, bead } = steps[i];
        return mystery >= 0 && hasSlides(set) ? <RosarySlide set={set} mysteryIdx={mystery} bead={bead} /> : null;
      }}
      options={
        <>
          <Segmented label="Mysteries" value={set} onChange={(s) => setPick({ set: s, only: only === null ? null : 0 })} options={SET_KEYS.map((k) => [k, k] as const)} />
          <Segmented label="How much" value={only === null ? "all" : "one"} onChange={(v) => setPick({ set, only: v === "all" ? null : 0 })} options={[["all", "The whole Rosary"], ["one", "One decade"]]} />
          {only !== null && (
            <div role="group" aria-label="Which mystery" style={{ background: "var(--bone-raised)", border: "1px solid var(--stone-200)", borderRadius: 18, padding: "4px 16px" }}>
              {mysteriesOf(set).map((m, i) => (
                <button key={m.name} type="button" aria-pressed={i === only} onClick={() => setPick({ set, only: i })}
                  style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 52, padding: "8px 0", border: "none", borderTop: i ? "1px solid var(--stone-200)" : "none", background: "transparent", cursor: "pointer", textAlign: "left", fontFamily: "var(--font-body)", fontWeight: i === only ? 700 : 500, fontSize: 17, color: "var(--ink)" }}>
                  <span style={{ flex: 1 }}>{m.name}</span>
                  {i === only && <LucideIcon name="check" size={20} />}
                </button>
              ))}
            </div>
          )}
        </>
      }
      after={only === null && (
        <Link href="/auxilium" style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 16, color: "var(--gold-deep)", padding: "12px 0" }}>
          Go on to the Auxilium Christianorum
        </Link>
      )}
    />
  );
}
