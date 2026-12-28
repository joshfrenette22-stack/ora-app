"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BeadPrayer } from "@/components/BeadPrayer";
import { RosarySlide } from "@/components/RosarySlide";
import { Segmented } from "@/components/Segmented";
import { LucideIcon } from "@/components/UI";
import { WEEKDAY_SET } from "@/data/content";
import { hasSlides } from "@/data/rosarySlides";
import { buildSteps, mysteriesOf, SET_KEYS, type SetKey } from "@/lib/rosarySteps";

/** Which Rosary: a set of mysteries, and one decade of it or (null) all five. */
interface Pick { set: SetKey; only: number | null }

const DAYS: Record<SetKey, string> = {
  Joyful: "Mondays and Saturdays", Luminous: "Thursdays",
  Sorrowful: "Tuesdays and Fridays", Glorious: "Wednesdays and Sundays",
};
const LAST_KEY = "ora-rosary";
const DAY_MS = 24 * 60 * 60 * 1000;
const placeKey = ({ set, only }: Pick) => `rosary:${set}:${only ?? "all"}`;

/** The Rosary left unfinished in the last day, if there is one. */
function unfinished(): Pick | null {
  try {
    const { set, only, at } = JSON.parse(localStorage.getItem(LAST_KEY) ?? "{}");
    const known = SET_KEYS.includes(set) && Date.now() - at < DAY_MS;
    return known && localStorage.getItem(`pw-pos:${placeKey({ set, only })}`) ? { set, only } : null;
  } catch {
    return null;
  }
}

export default function RosaryPage() {
  // Unknown until the page is on the phone: only the phone knows the day and the place.
  const [pick, setPick] = useState<Pick | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPick(unfinished() ?? { set: WEEKDAY_SET[new Date().getDay()], only: null });
  }, []);
  const steps = useMemo(() => (pick ? buildSteps(pick.set, pick.only) : []), [pick]);
  if (!pick) return null;

  const { set, only } = pick;
  const today = WEEKDAY_SET[new Date().getDay()] === set;
  return (
    <BeadPrayer
      key={placeKey(pick)}
      steps={steps}
      storageKey={placeKey(pick)}
      name={only === null ? "the Rosary" : "a decade of the Rosary"}
      about={`The ${set} Mysteries${today ? ", as the Church prays them today" : ` are usually prayed on ${DAYS[set]}`}.`}
      art="section-rosary"
      journey="rosary"
      doneHref="/"
      onBegin={() => { try { localStorage.setItem(LAST_KEY, JSON.stringify({ set, only, at: Date.now() })); } catch { /* ignore */ } }}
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
