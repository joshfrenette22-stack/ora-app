"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Divider, Ic, LitMark, Pattee } from "@/components/Missal";
import { DayRules } from "@/components/DayNav";
import { TextSizeButtons } from "@/components/TextSizeButtons";
import { ListenButton, SpokenText, useNarration, useRegisterNarration, wordHandler, type Narration, type NarrationSegment } from "@/components/PrayerPlayer";
import { countWords } from "@/lib/words";
import { saintSpeeches } from "@/lib/narration";
import type { SaintDay, SaintEntry } from "@/lib/dayTypes";
import { fromISO, localDateISO, shiftISO } from "@/lib/clientDate";

/* About this day (design/boards/Saint.html). */

const LIFE: React.CSSProperties = { fontSize: 20.5, textAlign: "justify", hyphens: "auto" };
const NAME: React.CSSProperties = { fontSize: 34 };

// Every prayer line in the lives begins with these two words; the box's label says them.
const PRAY_TODAY = "Pray today ";

function spokenFor(narration: Narration, id: string) {
  return {
    active: narration.status !== "idle" && narration.current?.id === id,
    wordIndex: narration.wordIndex,
    onWord: wordHandler(narration, id),
  };
}

/** One saint or feast: who it was, the life, a line of Scripture, and today's prayer. */
function Entry({ entry, i, narration, over, controls }: { entry: SaintEntry; i: number; narration: Narration; over?: React.ReactNode; controls?: React.ReactNode }) {
  const life = spokenFor(narration, `life-${i}`);
  const prayer = spokenFor(narration, `pray-${i}`);
  const about = [entry.role, entry.dates].filter(Boolean).join(" · ");
  const labelled = entry.pray.startsWith(PRAY_TODAY);
  const pray = labelled ? entry.pray.slice(PRAY_TODAY.length) : entry.pray;
  return (
    <section style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <header style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 4 }}>
        {over}
        {i > 0 && <div className="rub" style={{ fontSize: 16.5 }}>You may also remember</div>}
        <h2 className="h1" style={NAME}><SpokenText as="span" text={entry.name} {...life} /></h2>
        {about && <div className="caps soft">{about}</div>}
      </header>

      {controls}

      <p style={{ fontStyle: "italic", fontSize: 21, textAlign: "center" }}>{entry.line}</p>

      <SpokenText className="drop" text={entry.life} {...life} wordOffset={countWords(entry.name)} style={LIFE} />

      {entry.verse && (
        <figure style={{ margin: 0 }}>
          <SpokenText as="blockquote" text={entry.verse.text} {...spokenFor(narration, `verse-${i}`)} style={{ fontStyle: "italic", fontSize: 21, margin: 0 }} />
          <figcaption className="rub" style={{ textAlign: "right", fontSize: 17 }}>{entry.verse.cite}</figcaption>
        </figure>
      )}

      <div className="box">
        <div>
          <div className="caps red" style={{ textAlign: "center" }}>
            {labelled ? <SpokenText as="span" text={PRAY_TODAY.trim()} {...prayer} /> : "Pray today"}
          </div>
          <SpokenText
            text={pray.charAt(0).toUpperCase() + pray.slice(1)} {...prayer} wordOffset={labelled ? countWords(PRAY_TODAY) : 0}
            style={{ textAlign: "center", marginTop: 6 }}
          />
        </div>
      </div>

      {entry.patron && <p className="soft" style={{ fontSize: 16, fontStyle: "italic" }}>Patron: {entry.patron}</p>}

      <p className="soft" style={{ fontSize: 16, fontStyle: "italic" }}>
        {entry.sources.length > 1 ? "Sources" : "Source"}:{" "}
        {entry.sources.map((s, n) => (
          <span key={s.url}>
            {n > 0 && "; "}
            <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ textDecoration: "underline", textUnderlineOffset: 3, padding: "12px 0", margin: "-12px 0" }}>{s.title.replace(": ", ", ")}</a>
          </span>
        ))}.
      </p>
    </section>
  );
}

function Opening() {
  const bars: [string, number][] = [["45%", 10], ["80%", 30], ["55%", 10], ["100%", 12], ["100%", 12], ["96%", 12], ["70%", 12]];
  return (
    <div role="status" aria-label="Loading the day" style={{ display: "flex", flexDirection: "column", gap: 14, alignItems: "center" }}>
      {bars.map(([width, height], n) => <div key={n} className="ldr" style={{ width, height, animationDelay: `${n / 10}s`, alignSelf: n > 2 ? "flex-start" : undefined }} />)}
    </div>
  );
}

const NOTHING: NarrationSegment[] = [];

export default function SaintsPage() {
  // Today is worked out after mount: the server may be in another time zone.
  const [date, setDate] = useState<string | null>(null);
  const [days, setDays] = useState<Record<string, SaintDay>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // "/saints?date=2027-03-26" opens another day; the calendar links there.
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("date");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDate(asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : localDateISO());
  }, []);

  const day = date ? days[date] : undefined;
  const missing = !!date && !day;
  useEffect(() => {
    if (!date || !missing) return;
    let alive = true;
    fetch(`/api/saints?date=${date}`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d: SaintDay) => { if (alive) { setDays((prev) => ({ ...prev, [date]: d })); setFailed(null); } })
      .catch(() => { if (alive) setFailed(date); });
    return () => { alive = false; };
  }, [date, missing, attempt]);

  const segments = useMemo(() => (day ? saintSpeeches(day) : NOTHING), [day]);
  const narration = useNarration({ segments });
  useRegisterNarration(narration, day ? day.name : "About This Day", false, "splash-altar", "hopeful");

  function go(days: number) {
    if (!date) return;
    narration.stop();
    setDate(shiftISO(date, days));
  }

  const shown = date ? fromISO(date) : null;
  const isToday = date === localDateISO();

  const over = day && (
    <div className="rub" style={{ fontSize: 16.5, display: "flex", gap: 9, alignItems: "center", justifyContent: "center" }}>
      <LitMark colour={day.color} /> {day.rankLabel}{day.label !== day.rankLabel && ` · ${day.label}`}
    </div>
  );
  const controls = day && (
    <>
      <DayRules rules={day.rules} />
      <Divider />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        {segments.length > 0 ? <ListenButton narration={narration} label="Listen" /> : <span />}
        <TextSizeButtons />
      </div>
    </>
  );

  return (
    <div className="gut" style={{ maxWidth: 560, margin: "0 auto", padding: "18px 22px 28px", display: "flex", flexDirection: "column", gap: 18 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
        <button type="button" className="ib" aria-label="The day before" onClick={() => go(-1)}><Ic name="back" /></button>
        <div aria-live="polite" style={{ textAlign: "center", minWidth: 0 }}>
          <div className="rub" style={{ fontSize: 16, minHeight: 23 }}>{shown ? `${shown.toLocaleDateString("en-US", { weekday: "long" })}${isToday ? " · Today" : ""}` : " "}</div>
          <div className="h1" style={{ fontSize: 25, minHeight: 28 }}>{shown ? shown.toLocaleDateString("en-US", { month: "long", day: "numeric" }) : " "}</div>
        </div>
        <button type="button" className="ib" aria-label="The day after" onClick={() => go(1)}><Ic name="fwd" /></button>
      </div>

      {day ? (
        <>
          {/* The first name stands over the rule; listening and text size come under it. */}
          {day.entries.length > 0 ? (
            day.entries.map((e, i) => (
              <div key={e.name} style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                {i > 0 && <Divider />}
                <Entry entry={e} i={i} narration={narration} over={i === 0 ? over : undefined} controls={i === 0 ? controls : undefined} />
              </div>
            ))
          ) : (
            <section style={{ display: "flex", flexDirection: "column", gap: 18 }}>
              <header style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 4 }}>
                {over}
                <h2 className="h1" style={NAME}><SpokenText as="span" text={day.name} {...spokenFor(narration, "note")} /></h2>
              </header>
              {controls}
              <SpokenText className={day.note.length >= 90 ? "drop" : undefined} text={day.note} {...spokenFor(narration, "note")} wordOffset={countWords(day.name)} style={LIFE} />
            </section>
          )}

          {day.gospel && <Link className="btn btn2" href={`/readings?date=${date}`}>The Gospel · {day.gospel.replace(/(\d)-(\d)/g, "$1–$2")}</Link>}
        </>
      ) : failed && failed === date ? (
        <section role="status" style={{ display: "flex", flexDirection: "column", gap: 10, textAlign: "center", padding: "14px 0" }}>
          <span className="red" style={{ alignSelf: "center" }}><Pattee size={22} /></span>
          <p>This day couldn’t be loaded. Check your connection and try again.</p>
          <button type="button" className="btn btn2" style={{ alignSelf: "center" }} onClick={() => { setFailed(null); setAttempt((n) => n + 1); }}>Try again</button>
        </section>
      ) : (
        <Opening />
      )}
    </div>
  );
}
