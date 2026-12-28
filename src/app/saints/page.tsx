"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Fleuron } from "@/components/Sacred";
import { Illustration } from "@/components/Illustration";
import { Kicker, LucideIcon } from "@/components/UI";
import { DayNav, DayRules, LitDot } from "@/components/DayNav";
import { ListenButton, SpokenText, useNarration, useRegisterNarration, type NarrationSegment } from "@/components/PrayerPlayer";
import { countWords } from "@/lib/words";
import { saintSpeeches } from "@/lib/narration";
import type { SaintDay, SaintEntry } from "@/lib/dayTypes";
import { fromISO, localDateISO, shiftISO } from "@/lib/clientDate";

const BODY: React.CSSProperties = { fontFamily: "var(--font-body)", fontSize: 18, lineHeight: 1.7, color: "var(--ink-700)", margin: 0 };
const META: React.CSSProperties = { fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 14, color: "var(--ink-500)", lineHeight: 1.5 };
const NAME: React.CSSProperties = { fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 36, color: "var(--ink)", letterSpacing: "-.02em", lineHeight: 1.12, margin: 0 };

/** One saint or feast: who it was, the life, a line of Scripture, and today's prayer. */
function Entry({ entry, i, activeId, wordIndex }: { entry: SaintEntry; i: number; activeId?: string; wordIndex: number }) {
  const about = [entry.role, entry.dates].filter(Boolean).join(" · ");
  return (
    <section style={{ display: "grid", gap: 20 }}>
      <div style={{ display: "grid", gap: 8 }}>
        {i > 0 && <Kicker>You may also remember</Kicker>}
        <h2 className="pw-saint-name" style={NAME}>{entry.name}</h2>
        {about && <div style={META}>{about}</div>}
        <p style={{ ...BODY, color: "var(--ink)" }}>{entry.line}</p>
      </div>

      <SpokenText text={entry.life} active={activeId === `life-${i}`} wordIndex={wordIndex} wordOffset={countWords(entry.name)} style={BODY} />

      {entry.verse && (
        <figure style={{ margin: 0 }}>
          <SpokenText
            as="blockquote" text={entry.verse.text} active={activeId === `verse-${i}`} wordIndex={wordIndex}
            style={{ fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 21, lineHeight: 1.5, color: "var(--ink)", margin: 0 }}
          />
          <figcaption style={{ ...META, marginTop: 8 }}>{entry.verse.cite}</figcaption>
        </figure>
      )}

      <div style={{ background: "var(--gold-faint)", borderRadius: 14, padding: "16px 18px" }}>
        <SpokenText text={entry.pray} active={activeId === `pray-${i}`} wordIndex={wordIndex}
          style={{ ...BODY, fontWeight: 500, fontSize: 17, lineHeight: 1.55, color: "var(--ink)" }} />
      </div>

      {entry.patron && <div style={META}>Patron: {entry.patron}</div>}

      <div style={META}>
        {entry.sources.length > 1 ? "Sources" : "Source"}:{" "}
        {entry.sources.map((s, n) => (
          <span key={s.url}>
            {n > 0 && ", "}
            <a href={s.url} target="_blank" rel="noopener noreferrer" style={{ color: "var(--gold-deep)", textUnderlineOffset: 3 }}>{s.title}</a>
          </span>
        ))}
      </div>
    </section>
  );
}

function Skeleton() {
  const bar = (w: string, h = 14) => <div style={{ height: h, width: w, borderRadius: 7, background: "var(--stone-200)" }} />;
  return (
    <div className="pw-shimmer" role="status" aria-label="Loading the day" style={{ display: "grid", gap: 14 }}>
      {bar("35%")}{bar("80%", 34)}{bar("55%")}<div style={{ height: 8 }} />{bar("100%")}{bar("100%")}{bar("96%")}{bar("70%")}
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
  useRegisterNarration(narration, day ? `Listen · ${day.name}` : "Listen", false, "splash-altar");
  const activeId = narration.status !== "idle" ? narration.current?.id : undefined;

  function go(days: number) {
    if (!date) return;
    narration.stop();
    setDate(shiftISO(date, days));
  }

  const shown = date ? fromISO(date) : null;
  const isToday = date === localDateISO();

  return (
    <div className="pw-saints-pad" style={{ maxWidth: 560, margin: "0 auto", padding: "28px 20px 64px", position: "relative", overflow: "hidden", display: "grid", gap: 26 }}>
      <div style={{ position: "absolute", top: 40, right: -60, pointerEvents: "none", zIndex: 0 }}>
        <Illustration name="splash-altar" alt="" size={320} invertOnDark opacity={0.12} />
      </div>

      <div style={{ position: "relative" }}>
        <DayNav
          small={shown ? `${shown.toLocaleDateString("en-US", { weekday: "long" })}${isToday ? " · Today" : ""}` : " "}
          title={shown ? shown.toLocaleDateString("en-US", { month: "long", day: "numeric" }) : " "}
          before="The day before" after="The day after" onBefore={() => go(-1)} onAfter={() => go(1)}
        />
      </div>

      <div style={{ position: "relative", display: "grid", gap: 24 }}>
        {day ? (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 9, ...META }}>
              <LitDot color={day.color} /> {day.rankLabel}{day.label !== day.rankLabel && ` · ${day.label}`}
            </div>

            {segments.length > 0 && <ListenButton narration={narration} label="Listen" />}
            <DayRules rules={day.rules} />

            {day.entries.length > 0 ? (
              day.entries.map((e, i) => (
                <div key={e.name} style={{ display: "grid", gap: 24 }}>
                  {i > 0 && <Fleuron width={180} style={{ margin: "8px auto" }} />}
                  <Entry entry={e} i={i} activeId={activeId} wordIndex={narration.wordIndex} />
                </div>
              ))
            ) : (
              <section style={{ display: "grid", gap: 16 }}>
                <h2 className="pw-saint-name" style={NAME}>{day.name}</h2>
                <SpokenText text={day.note} active={activeId === "note"} wordIndex={narration.wordIndex} wordOffset={countWords(day.name)} style={BODY} />
              </section>
            )}

            {day.gospel && (
              <Link href={`/readings?date=${date}`} style={{ ...META, fontSize: 16, color: "var(--gold-deep)", display: "inline-flex", alignItems: "center", gap: 8, minHeight: 44, textDecoration: "none" }}>
                Read the Gospel: {day.gospel} <LucideIcon name="arrow-right" size={16} />
              </Link>
            )}
          </>
        ) : failed && failed === date ? (
          <div style={{ display: "grid", gap: 14, justifyItems: "start" }}>
            <p style={BODY}>This day couldn’t be loaded. Check your connection and try again.</p>
            <button type="button" onClick={() => { setFailed(null); setAttempt((n) => n + 1); }} style={{ minHeight: 48, padding: "0 22px", borderRadius: 12, border: "1px solid var(--stone-300)", background: "var(--bone-raised)", color: "var(--ink)", fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 15, cursor: "pointer" }}>Try again</button>
          </div>
        ) : (
          <Skeleton />
        )}
      </div>
    </div>
  );
}
