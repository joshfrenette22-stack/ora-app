"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DayRules, LitDot } from "@/components/DayNav";
import { YourDay } from "@/components/YourDay";
import { goodFor, TIMES, timeOfDay, type Suggestion, type TimeOfDay } from "@/lib/goodForNow";
import { reginaCaeliDay } from "@/lib/churchYear";
import { localDateISO } from "@/lib/clientDate";
import { unfinishedRosary } from "@/lib/rosaryPlace";
import { fetchToday, type TodayData } from "@/lib/todayData";
import { getCachedName } from "@/lib/user";

const META: React.CSSProperties = { fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 15, lineHeight: 1.45, color: "var(--ink-500)" };
const BODY: React.CSSProperties = { fontFamily: "var(--font-body)", fontSize: 17, lineHeight: 1.55, color: "var(--ink-700)", margin: 0 };

/** What only the phone knows: the time, the person's name, a Rosary left halfway. */
interface Here { time: TimeOfDay; reginaCaeli: boolean; name: string | null; rosary: string | null }

function readHere(): Here {
  const [y, m, d] = localDateISO().split("-").map(Number);
  return {
    time: timeOfDay(new Date()),
    reginaCaeli: reginaCaeliDay(new Date(Date.UTC(y, m - 1, d))),
    name: getCachedName(),
    rosary: unfinishedRosary()?.at ?? null,
  };
}

const GOOD_FOR: Record<TimeOfDay, string> = {
  Morning: "Good for the morning", Noon: "Good for noon", "3 PM": "Good for 3 PM", Evening: "Good for the evening", Night: "Good for the night",
};

export default function TodayPage() {
  // Nothing stands in for the day while it loads: a sample would be read as today's.
  const [data, setData] = useState<TodayData | null>(null);
  const [failed, setFailed] = useState(false);
  const [here, setHere] = useState<Here | null>(null);
  // Another time of day, once someone taps it.
  const [picked, setPicked] = useState<TimeOfDay | null>(null);

  useEffect(() => {
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHere(readHere());
    fetchToday()
      .then((d) => { if (alive) setData(d); })
      .catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, []);

  const time = picked ?? here?.time;
  const carryOn = !picked && here?.rosary;
  const suggestion: Suggestion | null = !here || !time ? null
    : carryOn ? { title: "The Rosary", line: `You stopped at ${here.rosary}`, href: "/rosary" }
    : goodFor(time, here.reginaCaeli);

  return (
    <div className="pw-today-pad" style={{ padding: "32px 44px 64px", maxWidth: 640, margin: "0 auto", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 22 }}>
      {/* The day in the Church */}
      <section style={{ display: "grid", gap: 10, minHeight: 182, alignContent: "start" }}>
        {data ? (
          <>
            <div style={{ ...META, display: "flex", alignItems: "center", gap: 9, flexWrap: "wrap" }}>
              <LitDot color={data.liturgical.color} />
              {[...new Set([data.saint.rankLabel, data.liturgical.label])].join(" · ")}
            </div>
            <h1 style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 32, lineHeight: 1.15, letterSpacing: "-.015em", color: "var(--ink)", margin: 0 }}>{data.liturgical.name}</h1>
            <p style={BODY}>{data.saint.line}</p>
            <DayRules rules={data.rules} />
            <Link href="/saints" style={{ ...META, fontSize: 16, color: "var(--gold-deep)", minHeight: 44, display: "inline-flex", alignItems: "center", justifySelf: "start" }}>About this day</Link>
          </>
        ) : failed && (
          <p role="status" style={BODY}>The day couldn’t be loaded. Check your connection, then open this page again. You can still pray.</p>
        )}
      </section>

      {/* One prayer that fits the hour */}
      <section aria-live="polite" style={{ display: "grid", gap: 14, background: "var(--surface-ink)", borderRadius: 22, padding: 22, minHeight: 212, alignContent: "space-between" }}>
        {suggestion && (
          <>
            <div style={{ display: "grid", gap: 6 }}>
              <div style={{ ...META, color: "#CFC4B2" }}>{carryOn ? "Where you left off" : picked ? GOOD_FOR[picked] : "Good for now"}{here?.name && !picked ? `, ${here.name}` : ""}</div>
              <h2 style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 31, lineHeight: 1.15, letterSpacing: "-.01em", color: "#F6F0E6", margin: 0 }}>{suggestion.title}</h2>
              <p style={{ ...BODY, fontSize: 16, color: "#E0D6C6" }}>{suggestion.line}</p>
            </div>
            <Link href={suggestion.href} style={{ display: "grid", placeItems: "center", minHeight: 56, borderRadius: 16, background: "#F6F0E6", color: "#1B1916", fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 17, textDecoration: "none" }}>
              {carryOn ? "Carry on" : "Begin"}
            </Link>
          </>
        )}
      </section>

      <div role="group" aria-label="Another time of day" style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: -8 }}>
        {TIMES.map((t) => {
          const on = t === time && !carryOn;
          return (
            <button key={t} type="button" aria-pressed={on} onClick={() => setPicked(t)}
              style={{ flex: "1 0 auto", minHeight: 44, padding: "8px 6px", borderRadius: 12, cursor: "pointer", border: "1px solid", borderColor: on ? "var(--ink)" : "var(--stone-200)", background: on ? "var(--ink)" : "var(--bone-raised)", color: on ? "var(--bone)" : "var(--ink)", fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 14.5 }}>
              {t}
            </button>
          );
        })}
      </div>

      <YourDay readings={data?.readings} />
    </div>
  );
}
