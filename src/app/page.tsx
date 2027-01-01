"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DayRules } from "@/components/DayNav";
import { Divider, LitMark, Pattee, Plate } from "@/components/Missal";
import { NoSignalNotice } from "@/components/NoSignal";
import { YourDay } from "@/components/YourDay";
import { goodFor, TIMES, timeOfDay, type Suggestion, type TimeOfDay } from "@/lib/goodForNow";
import { reginaCaeliDay } from "@/lib/churchYear";
import { fromISO, localDateISO } from "@/lib/clientDate";
import type { SaintDay } from "@/lib/dayTypes";
import { keptThrough } from "@/lib/noSignal";
import type { PlateKey } from "@/lib/plates";
import { unfinishedRosary } from "@/lib/rosaryPlace";
import { fetchToday, type TodayData } from "@/lib/todayData";
import { getCachedName } from "@/lib/user";
import { ContentsRow } from "./pray/ContentsRow";
import { commonPlate, feastPlate } from "./saints/dayPlate";

/** What only the phone knows: the time, the person's name, a Rosary left halfway,
 *  whether there is a signal and whether the week ahead is kept. */
interface Here { time: TimeOfDay; reginaCaeli: boolean; name: string | null; rosary: string | null; signal: boolean; weekKept: boolean }

function readHere(): Here {
  const today = localDateISO();
  const [y, m, d] = today.split("-").map(Number);
  const kept = keptThrough();
  return {
    time: timeOfDay(new Date()),
    reginaCaeli: reginaCaeliDay(new Date(Date.UTC(y, m - 1, d))),
    name: getCachedName(),
    rosary: unfinishedRosary()?.at ?? null,
    signal: navigator.onLine,
    weekKept: !!kept && kept >= today,
  };
}

const GOOD_FOR: Record<TimeOfDay, string> = {
  Morning: "Good for the morning", Noon: "Good for noon", "3 PM": "Good for 3 PM", Evening: "Good for the evening", Night: "Good for the night",
};

/** The engraving beside each prayer the page puts forward. */
const PLATE_FOR: Record<string, PlateKey> = {
  "Morning Prayer": "lectern", "Evening Prayer": "lectern", "Night Prayer": "compline",
  "The Angelus": "angelus", "The Regina Caeli": "angelus", "Divine Mercy Chaplet": "mercy", "The Rosary": "rosary",
};

const sentence = (s: string) => (/[.!?…]$/.test(s) ? s : `${s}.`);

/** The day in the Church. A feast with its own engraving, or a saint's memorial, is set
 *  in the middle under its plate (boards FeastToday and SaintCommon); any other day
 *  reads from the left (board Today). */
function DayHead({ data, role }: { data: TodayData; role: string | null }) {
  const { liturgical: lit, saint } = data;
  const dateLine = `${fromISO(data.date).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })} · ${lit.label}`;
  const rank = saint.rankLabel !== lit.label ? saint.rankLabel : null;
  const own = feastPlate(lit.name, lit.label.startsWith("Advent") ? "Advent" : "", lit.rank === "sunday");
  const feast = !!own || lit.rank === "solemnity" || lit.rank === "feast";
  const about = (
    <Link className="rub" href="/saints" style={{ minHeight: 44, display: "inline-flex", alignItems: "center", textDecoration: "underline", textUnderlineOffset: 3 }}>About this day</Link>
  );

  if (feast || lit.rank === "memorial") {
    const plate = feast ? own : role ? commonPlate(role) : null;
    return (
      <>
        <section style={{ textAlign: "center" }}>
          <div className="rub" style={{ fontSize: 17 }}>{dateLine}</div>
          <h1 className="h1" style={{ marginTop: 2 }}>{lit.name}</h1>
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 8, marginTop: 6 }}>
            <LitMark colour={lit.color} />
            <span className="caps soft">{feast ? [rank, lit.color].filter(Boolean).join(" · ") : rank ?? lit.color}</span>
          </div>
        </section>
        {plate && feast && (
          <figure style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
            <Plate name={plate} width={214} height={300} />
            <figcaption className="rub" style={{ fontSize: 17, textAlign: "center" }}>{saint.line}</figcaption>
          </figure>
        )}
        {plate && !feast && (
          <figure style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "center" }}>
            <Plate name={plate} width={190} height={286} />
          </figure>
        )}
        {!(plate && feast) && <p className="drop">{saint.line}</p>}
        <DayRules rules={data.rules} />
        <div style={{ textAlign: "center", marginTop: -8 }}>{about}</div>
      </>
    );
  }

  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div className="rub" style={{ fontSize: 16.5, display: "flex", alignItems: "center", gap: 9 }}>
        <LitMark colour={lit.color} />
        {dateLine}
      </div>
      <h1 className="h1">{lit.name}</h1>
      {rank && <div className="caps soft">{rank}</div>}
      <p>{saint.line}</p>
      <DayRules rules={data.rules} />
      <div style={{ alignSelf: "flex-start" }}>{about}</div>
    </section>
  );
}

/** While the day is on its way (board Loading). */
function DayOpening() {
  const bars: [string, number][] = [["62%", 10], ["92%", 26], ["58%", 26], ["100%", 12], ["74%", 12]];
  return (
    <section aria-busy="true" aria-label="Loading the day" style={{ display: "flex", flexDirection: "column", gap: 12, minHeight: 150 }}>
      {bars.map(([width, height], i) => <div key={i} className="ldr" style={{ width, height, animationDelay: `${i / 10}s` }} />)}
      <p className="rub" role="status" style={{ fontSize: 17 }}>Opening today’s page…</p>
    </section>
  );
}

const PAGE: React.CSSProperties = { padding: "18px 22px 28px", display: "flex", flexDirection: "column", gap: 18, maxWidth: 640, margin: "0 auto" };

export default function TodayPage() {
  // Nothing stands in for the day while it loads: a sample would be read as today's.
  const [data, setData] = useState<TodayData | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [here, setHere] = useState<Here | null>(null);
  // On a saint's memorial: what kind of saint, for the plate that stands in.
  const [role, setRole] = useState<string | null>(null);
  // Another time of day, once someone taps it.
  const [picked, setPicked] = useState<TimeOfDay | null>(null);

  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHere(readHere());
    fetchToday()
      .then((d) => {
        if (!alive) return;
        setData(d);
        if (d.liturgical.rank !== "memorial") return;
        fetch(`/api/saints?date=${d.date}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((day: SaintDay | null) => { if (alive && day?.entries[0]) setRole(day.entries[0].role); })
          .catch(() => {});
      })
      .catch(() => { if (alive) setFailed(true); });
    const signal = () => setHere((h) => h && { ...h, signal: navigator.onLine });
    window.addEventListener("online", signal);
    window.addEventListener("offline", signal);
    return () => {
      alive = false;
      window.removeEventListener("online", signal);
      window.removeEventListener("offline", signal);
    };
  }, [attempt]);

  // The day couldn't be fetched: say so, and point at what needs no signal (board LoadFail).
  if (failed && !data) {
    return (
      <div className="gut" style={PAGE}>
        {here && !here.signal && <NoSignalNotice />}
        <section role="status" style={{ display: "flex", flexDirection: "column", gap: 10, textAlign: "center", padding: "14px 0" }}>
          <span className="red" style={{ alignSelf: "center" }}><Pattee size={22} /></span>
          <h1 className="h1">The day couldn’t be loaded</h1>
          <p>Check your connection, then open this page again.</p>
          <button type="button" className="btn btn2" style={{ alignSelf: "center" }} onClick={() => { setFailed(false); setAttempt((n) => n + 1); }}>Try again</button>
        </section>
        <Divider />
        <section>
          <div className="hr"><h2 className="caps" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>You can still pray</h2></div>
          <ContentsRow href="/rosary" name="The Rosary" detail="Kept on this phone" />
          {here?.weekKept && <ContentsRow href="/hours" name="The Hours" detail="The week ahead is kept" />}
          <ContentsRow href="/devotions" name="Devotions" detail="Kept on this phone" />
        </section>
      </div>
    );
  }

  const time = picked ?? here?.time;
  const carryOn = !picked && here?.rosary;
  const suggestion: Suggestion | null = !here || !time ? null
    : carryOn ? { title: "The Rosary", line: `You stopped at ${here.rosary}`, href: "/rosary" }
    : goodFor(time, here.reginaCaeli);
  const plate = suggestion ? PLATE_FOR[suggestion.title] : undefined;

  return (
    <div className="gut" style={PAGE}>
      {data ? <DayHead data={data} role={role} /> : <DayOpening />}

      {/* One prayer that fits the hour */}
      <section className="box" data-tour="hour" aria-live="polite">
        <div style={{ display: "flex", flexDirection: "column", gap: 14, minHeight: 230 }}>
          {suggestion ? (
            <>
              {/* With large words on a narrow phone the words go under the plate, so no word breaks. */}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", justifyContent: "center", flex: 1 }}>
                {plate && <Plate name={plate} width={92} height={128} />}
                <div style={{ minWidth: 0, flex: "1 1 136px" }}>
                  <div className="rub" style={{ fontSize: 16.5 }}>{carryOn ? "Where you left off" : picked ? GOOD_FOR[picked] : "Suggested for this hour"}{here?.name && !picked ? `, ${here.name}` : ""}</div>
                  <h2 className="h2" style={{ fontSize: 26, marginTop: 2 }}>{suggestion.title}</h2>
                  <p style={{ marginTop: 4 }}>{sentence(suggestion.line)}</p>
                </div>
              </div>
              <Link className="btn" href={suggestion.href}>{carryOn ? "Carry on" : "Begin"}</Link>
            </>
          ) : (
            <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
              <div className="fr" style={{ width: 92, height: 128, flexShrink: 0, display: "grid", placeItems: "center" }}>
                <span className="ldc"><Pattee size={26} /></span>
              </div>
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
                <div className="ldr" style={{ width: "50%", height: 10, animationDelay: ".2s" }} />
                <div className="ldr" style={{ width: "86%", height: 22, animationDelay: ".3s" }} />
                <div className="ldr" style={{ width: "70%", height: 12, animationDelay: ".4s" }} />
              </div>
            </div>
          )}
        </div>
      </section>

      <div role="group" aria-label="Another time of day" style={{ display: "flex", justifyContent: "space-between", marginTop: -10 }}>
        {TIMES.map((t) => {
          const on = t === time && !carryOn;
          return <button key={t} type="button" className={`tab sc${on ? " on" : ""}`} style={{ minWidth: 44, justifyContent: "center" }} aria-pressed={on} onClick={() => setPicked(t)}>{t}</button>;
        })}
      </div>

      <YourDay readings={data?.readings} />
    </div>
  );
}
