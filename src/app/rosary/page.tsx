"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { MOOD_OF_MYSTERIES } from "@/lib/moods";
import { BeadPrayer, Choice, type BeadPlate } from "@/components/BeadPrayer";
import { Ic } from "@/components/Missal";
import { WEEKDAY_SET } from "@/data/content";
import type { PlateKey } from "@/lib/plates";
import { rememberRosary, rosaryPlaceKey, unfinishedRosary, type RosaryPick } from "@/lib/rosaryPlace";
import { buildSteps, mysteriesOf, SET_KEYS, type SetKey } from "@/lib/rosarySteps";

const DAYS: Record<SetKey, string> = {
  Joyful: "Mondays and Saturdays", Luminous: "Thursdays",
  Sorrowful: "Tuesdays and Fridays", Glorious: "Wednesdays and Sundays",
};
const DAYS_SHORT: Record<SetKey, string> = { Joyful: "Mon · Sat", Luminous: "Thursday", Sorrowful: "Tue · Fri", Glorious: "Wed · Sun" };
const ORDINALS = ["First", "Second", "Third", "Fourth", "Fifth"];
const NTH = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
const ROMAN = ["I", "II", "III", "IV", "V"];

/** The engraving of each mystery. */
const PLATES: Record<SetKey, (PlateKey | null)[]> = {
  Joyful: ["angelus", "visitation", "nativity", "presentation", "finding"],
  Luminous: ["luminous", "cana", "sermon", "transfig", "supper"],
  Sorrowful: ["agony", "scourging", "thorns", "carrying", "sorrowful"],
  Glorious: ["resurrection", "ascension", "pentecost", "assumption", "queen"],
};

/** Where the answering half of each prayer begins. */
const ANSWERS = ["Holy Mary, Mother of God", "Give us this day", "as it was in the beginning"];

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
  const mysteries = mysteriesOf(set);
  const mysteryName = (m: number) => `The ${ORDINALS[m]} ${set} Mystery`;
  const beadName = (bead: number) => (bead >= 1 && bead <= 10 ? `${NTH[bead - 1]} Hail Mary` : steps.find((s) => s.bead === bead)?.title ?? "");

  return (
    <BeadPrayer
      key={rosaryPlaceKey(pick)}
      steps={steps}
      storageKey={rosaryPlaceKey(pick)}
      name={only === null ? "the Rosary" : "a decade of the Rosary"}
      short="the Rosary"
      plate={{ name: "rosary", width: 230, height: 230, caption: `The ${set} Mysteries${today ? ", as the Church prays them today" : ` are usually prayed on ${DAYS[set]}`}.` }}
      art="section-rosary"
      mood={MOOD_OF_MYSTERIES[set]}
      journey="rosary"
      doneHref="/"
      onBegin={() => rememberRosary(pick)}
      answers={ANSWERS}
      listTitle={`The ${set} Mysteries`}
      summary={`The ${set} Mysteries · ${only === null ? "five decades" : "one decade"}`}
      head={(s, i) => {
        const m = steps[i].mystery;
        return m < 0 ? ["The Holy Rosary", s.part] : [mysteryName(m), only === null ? `Decade ${m + 1} of 5` : "One decade"];
      }}
      label={(s) => s.title.replace(/^(Hail Mary) (\d+ of 10)$/, "$1 · $2")}
      picture={(_, i): BeadPlate | null => {
        const m = steps[i].mystery;
        return m < 0 ? null : { name: PLATES[set][m] ?? "rosary", width: 176, height: 236, caption: mysteries[m].name };
      }}
      partName={(s, i) => (steps[i].mystery < 0 ? s.part : `${ROMAN[steps[i].mystery]}. ${s.heading}`)}
      stopped={(s, i) => {
        const { mystery, bead } = steps[i];
        return mystery < 0 ? [s.part, `${s.title}.`] : [mysteryName(mystery), `${s.heading}, at the ${beadName(bead)}.`];
      }}
      options={
        <>
          <div className="two" role="group" aria-label="Mysteries" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: "0 22px" }}>
            {SET_KEYS.map((k) => {
              const on = k === set;
              return (
                <button key={k} type="button" aria-pressed={on} className="row" onClick={() => setPick({ set: k, only: only === null ? null : 0 })}
                  style={{ border: 0, borderBottom: "1px solid var(--edge)", borderRadius: 0, background: "none", textAlign: "left", paddingBottom: 8, font: "inherit" }}>
                  <span className={on ? "red" : ""} style={{ fontSize: 21, fontWeight: on ? 600 : 500 }}>{k}</span>
                  <span style={{ flex: 1 }} />
                  <span className="soft" style={{ fontStyle: "italic", fontSize: 15.5 }}>{DAYS_SHORT[k]}</span>
                </button>
              );
            })}
          </div>
          <Choice label="How much" value={only === null ? "all" : "one"} onChange={(v) => setPick({ set, only: v === "all" ? null : 0 })} options={[["all", "The whole Rosary"], ["one", "One decade"]]} />
          {only !== null && (
            <div role="group" aria-label="Which mystery" style={{ borderBottom: "1px solid var(--edge)" }}>
              {mysteries.map((m, i) => {
                const on = i === only;
                return (
                  <button key={m.name} type="button" aria-pressed={on} onClick={() => setPick({ set, only: i })}
                    style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 48, padding: "6px 0", border: 0, borderTop: "1px solid var(--edge)", borderRadius: 0, background: "none", textAlign: "left", font: "inherit", fontSize: 21, fontWeight: on ? 600 : 500, lineHeight: 1.2, color: on ? "var(--red)" : "var(--ink)" }}>
                    <span style={{ flex: 1 }}>{ROMAN[i]}. {m.name}</span>
                    {on && <Ic name="check" size={20} />}
                  </button>
                );
              })}
            </div>
          )}
        </>
      }
      after={only === null && <Link className="btn btn2" href="/protection" style={{ flexShrink: 0 }}>Go on to the Prayers for Protection</Link>}
    />
  );
}
