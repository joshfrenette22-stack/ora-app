"use client";

import { useEffect, useMemo, useState } from "react";
import { Fleuron } from "@/components/Sacred";
import { Kicker } from "@/components/UI";
import { ListenButton, SpokenText, useNarration, useRegisterNarration, type Narration, type NarrationSegment } from "@/components/PrayerPlayer";
import { countWords } from "@/lib/words";
import { readingSpeech } from "@/lib/narration";
import type { DailyReadings, MassPart } from "@/lib/readings";
import { fromISO, localDateISO, shiftISO } from "@/lib/clientDate";
import { markPrayed } from "@/lib/journey";
import { Flame, Clock, BookOpen } from "lucide-react";
import { Illustration } from "@/components/Illustration";
import { DayNav } from "@/components/DayNav";
import { TextSizeButtons } from "@/components/TextSizeButtons";

/** What /api/readings answers: the readings and the day's name in the Church. */
type DayReadings = DailyReadings & { liturgical: { name: string; label: string; color: string } };

type Tab = "first" | "psalm" | "second" | "gospel";

const TAB_LABEL: Record<Tab, string> = {
  first: "First Reading",
  psalm: "Psalm",
  second: "Second Reading",
  gospel: "Gospel",
};

// Canonical proclamation order; the second reading only appears on Sundays/solemnities.
const TAB_ORDER: Tab[] = ["first", "psalm", "second", "gospel"];

// A row of choices: which Mass of the day, or Saturday against the Sunday vigil.
function Choice({ options }: { options: { label: string; on: boolean; set: () => void }[] }) {
  return (
    <div style={{
      display: "flex",
      flexWrap: "wrap",
      background: "var(--paper-edge)",
      borderRadius: 12,
      padding: 4,
      gap: 2,
      marginBottom: 16,
      width: "fit-content",
      maxWidth: "100%",
    }}>
      {options.map(({ label, on, set }) => (
        <button
          key={label}
          onClick={set}
          aria-pressed={on}
          style={{
            fontFamily: "var(--font-display)",
            fontWeight: on ? 600 : 500,
            fontSize: 14,
            letterSpacing: ".01em",
            padding: parts.length > 3 ? "11px" : "11px 14px",
            borderRadius: 9,
            border: "none",
            cursor: "pointer",
            background: on ? "var(--ink)" : "transparent",
            color: on ? "var(--bone)" : "var(--ink-500)",
            transition: "background 0.18s, color 0.18s",
            whiteSpace: "nowrap",
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

// The spoken dialogue framing a reading — what the reader says, and the reply.
const DIALOGUE: React.CSSProperties = {
  fontFamily: "var(--font-body)",
  fontStyle: "italic",
  fontSize: 16,
  color: "var(--stone-400)",
  lineHeight: 1.7,
};
const REPLY: React.CSSProperties = { color: "var(--gold-deep)", fontStyle: "normal", fontWeight: 600 };

const ALSO_TODAY = [
  { icon: <Flame size={16} strokeWidth={1.6} />, label: "Saint of the Day", sub: "Life, patronage & feast", href: "/saints" },
  { icon: <Clock size={16} strokeWidth={1.6} />, label: "Liturgy of the Hours", sub: "Pray the current hour", href: "/hours" },
  { icon: <BookOpen size={16} strokeWidth={1.6} />, label: "Devotions", sub: "Prayers & chaplets", href: "/devotions" },
];

// A placeholder bar in the shape of a line of text.
const bar = (width: string | number, height: number, marginBottom: number): React.CSSProperties => ({
  width, height, marginBottom, maxWidth: "100%", borderRadius: 6, background: "var(--stone-200)",
});

// Shown until the day's own readings arrive. It never carries reading text, so
// nobody starts on a passage that isn't the day's.
function LoadingReading() {
  return (
    <div role="status" aria-label="Loading the readings" style={{ maxWidth: 700 }}>
      <div className="pw-shimmer" aria-hidden>
        <div style={{ ...bar(300, 38, 24), borderRadius: 12 }} />
        <div style={{ ...bar(234, 52, 32), borderRadius: 14 }} />
        <div style={bar(90, 12, 16)} />
        <div style={bar(240, 34, 34)} />
        {["100%", "96%", "99%", "94%", "98%", "62%"].map((w, i) => <div key={i} style={bar(w, 15, 18)} />)}
      </div>
    </div>
  );
}

// One reading, laid out as it is proclaimed, with the spoken word highlighted.
function ReadingText({ part, narration }: { part: MassPart; narration: Narration }) {
  const reading = part.reading;
  const isPsalm = part.section === "psalm";

  // Word-highlight bookkeeping: the spoken segment reads
  // "<title>. <greeting> <intro> <refrain> <body> <acclamation>", so each block
  // starts where the blocks above it end. Keep these in step with `segments`.
  const speaking = narration.status !== "idle";
  const titleWords = countWords(reading.title);
  const greetingWords = reading.greeting ? countWords(reading.greeting.say) : 0;
  const introWords = reading.intro ? countWords(reading.intro) : 0;
  const refrainWords = isPsalm && reading.refrain ? countWords(reading.refrain) : 0;
  const greetingOffset = titleWords;
  const introOffset = greetingOffset + greetingWords;
  const refrainOffset = introOffset + introWords;
  const bodyOffset = refrainOffset + refrainWords;
  const acclamationOffset = bodyOffset + countWords(reading.body);

  return (
    <div style={{ maxWidth: 700 }}>

      <Kicker style={{ marginBottom: 10 }}>{reading.cite}</Kicker>

      <h1 className="pw-reveal pw-reading-title" style={{
        fontFamily: "var(--font-serif)",
        fontWeight: 500,
        fontSize: 40,
        lineHeight: 1.14,
        color: "var(--ink)",
        margin: "0 0 28px",
        letterSpacing: "-.015em",
      }}>
        {reading.title}
      </h1>

      {/* The dialogue that opens the reading: the Gospel is greeted first
          ("The Lord be with you.") and then announced; the other readings are
          only announced. The psalm has neither — it is the people's response
          to the first reading, not a reading itself. */}
      {(reading.greeting || reading.intro) && (
        <div style={{ ...DIALOGUE, margin: "0 0 24px" }}>
          {reading.greeting && (
            <div>
              <SpokenText as="span" text={reading.greeting.say} active={speaking} wordIndex={narration.wordIndex} wordOffset={greetingOffset} />
              <span style={REPLY}>{" "}— {reading.greeting.reply}</span>
            </div>
          )}
          {reading.intro && (
            <div style={reading.greeting ? { marginTop: 6 } : undefined}>
              <SpokenText as="span" text={reading.intro} active={speaking} wordIndex={narration.wordIndex} wordOffset={introOffset} />
              {reading.introReply && <span style={REPLY}>{" "}— {reading.introReply}</span>}
            </div>
          )}
        </div>
      )}

      {/* Psalm refrain block */}
      {isPsalm && reading.refrain && (
        <div style={{
          background: "var(--gold-faint)",
          borderRadius: 14,
          padding: "16px 20px",
          marginBottom: 28,
          fontFamily: "var(--font-body)",
          fontStyle: "italic",
          fontSize: 18,
          lineHeight: 1.55,
          color: "var(--ink-700)",
        }}>
          <div style={{
            fontFamily: "var(--font-display)",
            fontSize: 13,
            letterSpacing: ".02em",
            color: "var(--gold-deep)",
            fontStyle: "normal",
            marginBottom: 8,
            fontWeight: 600,
          }}>
            Refrain
          </div>
          <SpokenText as="span" text={reading.refrain} active={speaking} wordIndex={narration.wordIndex} wordOffset={refrainOffset} />
        </div>
      )}

      {/* Body with drop cap */}
      <SpokenText
        as="p"
        className="pw-dropcap"
        text={reading.body}
        active={speaking}
        wordIndex={narration.wordIndex}
        wordOffset={bodyOffset}
        style={{
          fontFamily: "var(--font-body)",
          fontSize: 19,
          lineHeight: 1.72,
          color: "var(--ink)",
          margin: "0 0 36px",
          letterSpacing: ".005em",
        }}
      />

      <Fleuron width={200} style={{ marginBottom: reading.acclamation ? 32 : 0 }} />

      {/* Closing acclamation — again, none after the psalm. */}
      {reading.acclamation && (
        <div style={DIALOGUE}>
          <SpokenText as="span" text={reading.acclamation.say} active={speaking} wordIndex={narration.wordIndex} wordOffset={acclamationOffset} />
          <span style={REPLY}>{" "}— {reading.acclamation.reply}</span>
        </div>
      )}

    </div>
  );
}

export default function ReadingsPage() {
  const [active, setActive] = useState<string>("first");
  // The last answer from the server and the address it came from. Until it matches
  // the day and Mass on screen, the page shows a loading state instead of `data`.
  const [loaded, setLoaded] = useState<{ url: string; data: DayReadings } | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // The day on screen, null until the page is on the phone: only the phone knows
  // which day it is for the reader. "/readings?date=2027-05-09" opens another day.
  const [day, setDay] = useState<string | null>(null);
  // On days with several Masses (Christmas, Holy Thursday…), the one picked here.
  const [mass, setMass] = useState<string | null>(null);
  // On Saturday, the evening Mass is the anticipated (vigil) Sunday Mass: it uses the
  // upcoming Sunday's readings, not Saturday's weekday Mass. Offer a choice, starting
  // on the vigil from mid-afternoon on when the Saturday is today.
  const [vigil, setVigil] = useState(false);
  const openDay = (iso: string) => {
    const now = new Date();
    setDay(iso);
    setMass(null);
    setVigil(iso === localDateISO(now) && now.getDay() === 6 && now.getHours() >= 15);
  };
  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("date");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    openDay(asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : localDateISO());
  }, []);
  const isSaturday = !!day && fromISO(day).getDay() === 6;
  // The day whose readings we show: Sunday when reading the vigil.
  const readingDay = day && vigil ? shiftISO(day, 1) : day;

  // A Saturday evening Mass has its own readings before some feasts (Pentecost, the
  // Assumption); the server falls back to the Sunday Mass when there are none.
  const massKey = mass ?? (vigil ? "vigil" : null);

  const url = readingDay ? `/api/readings?date=${readingDay}${massKey ? `&mass=${massKey}` : ""}` : null;

  useEffect(() => {
    if (!url) return;
    let alive = true;
    fetch(url)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: DayReadings) => { if (alive) { setLoaded({ url, data: d }); setFailedUrl(null); } })
      .catch(() => { if (alive) setFailedUrl(url); });
    return () => { alive = false; };
  }, [url, attempt]);

  const data = loaded?.data ?? null;
  const ready = loaded !== null && loaded.url === url;
  // Switching between the Masses of one day keeps the row of Masses in place.
  const sameDay = data?.date === readingDay;
  const failed = !ready && url !== null && failedUrl === url;

  // Tabs present today (second reading is omitted on weekdays). The Easter Vigil
  // brings its own longer list.
  const parts = useMemo<MassPart[]>(
    () => data?.parts ?? TAB_ORDER.filter((k) => data?.[k]).map((k) => ({ id: k, tab: TAB_LABEL[k], section: k, reading: data![k]! })),
    [data],
  );

  // Narrate the whole Mass in order; follow along by switching tabs. Each segment
  // is proclaimed as it is at Mass — introduction, text, closing acclamation —
  // so the spoken order matches what's on the page. The people's replies stay on
  // the page rather than in the narrator's mouth.
  const segments = useMemo<NarrationSegment[]>(() => {
    return parts.map(({ id, tab, section, reading: r }) => ({ id, label: r.cite || tab, text: readingSpeech(section, r) }));
  }, [parts]);

  const narration = useNarration({
    segments,
    onSegmentChange: (i) => { if (parts[i]) setActive(parts[i].id); },
    onComplete: () => markPrayed("readings"),
    storageKey: readingDay ? `readings:${readingDay}` : undefined,
  });
  useRegisterNarration(narration, "Listen to the Readings", false, "section-daily-mass");

  // A new day starts at its first reading. Only today's place is worth keeping.
  function go(iso: string) {
    narration.reset(0);
    openDay(iso);
    window.history.replaceState(null, "", iso === localDateISO() ? "/readings" : `/readings?date=${iso}`);
  }
  useEffect(() => {
    if (!readingDay) return;
    try {
      for (const k of Object.keys(localStorage)) if (/^pw-pos:readings(:|$)/.test(k) && k !== `pw-pos:readings:${readingDay}`) localStorage.removeItem(k);
    } catch { /* ignore */ }
  }, [readingDay]);
  const isToday = day === localDateISO();

  const part: MassPart | undefined = parts.find((p) => p.id === active) ?? parts[0];

  return (
    <div className="pw-readings" style={{ display: "flex", gap: 0, alignItems: "flex-start", minHeight: "100%", overflowX: "hidden" }}>

      {/* Main reading column */}
      <div className="pw-readings-main" style={{ flex: 1, width: "100%", padding: "40px 48px 72px", minWidth: 0, maxWidth: "100%", overflowX: "hidden" }}>

        <div style={{ maxWidth: 700, marginBottom: 22 }}>
          <DayNav
            small={day ? `${fromISO(day).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}${isToday ? " · Today" : ""}` : "\u00a0"}
            title={(sameDay && data?.liturgical.name) || "\u00a0"}
            before="The day before"
            after="The day after"
            onBefore={() => day && go(shiftISO(day, -1))}
            onAfter={() => day && go(shiftISO(day, 1))}
          />
          {day && !isToday && (
            <div style={{ textAlign: "center" }}>
              <button type="button" onClick={() => go(localDateISO())} style={{ minHeight: 44, padding: "0 12px", border: "none", background: "transparent", cursor: "pointer", fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 15, color: "var(--gold-deep)" }}>
                Back to today
              </button>
            </div>
          )}
        </div>

        {/* Saturday: choose the Saturday weekday Mass or the anticipated Sunday (vigil) Mass */}
        {isSaturday && (
          <Choice options={[
            { label: "Saturday", on: !vigil, set: () => { narration.reset(0); setVigil(false); setMass(null); } },
            { label: "Sunday Vigil", on: vigil, set: () => { narration.reset(0); setVigil(true); setMass(null); } },
          ]} />
        )}

        {/* Days with more than one Mass, or a choice of readings */}
        {sameDay && data?.masses && (
          <Choice options={data.masses.map(({ key, label }) => ({ label, on: key === (mass ?? data.mass), set: () => setMass(key) }))} />
        )}

        {failed && (
          <div role="alert" style={{ maxWidth: 700, fontFamily: "var(--font-body)", fontSize: 17, lineHeight: 1.6, color: "var(--ink-700)" }}>
            <p style={{ margin: "0 0 18px" }}>The readings didn’t load. Check your connection and try again.</p>
            <button
              onClick={() => { setFailedUrl(null); setAttempt((n) => n + 1); }}
              style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 13, padding: "11px 20px", borderRadius: 11, border: "1px solid var(--stone-200)", background: "var(--bone-raised)", color: "var(--ink)", cursor: "pointer" }}
            >
              Try again
            </button>
          </div>
        )}
        {!ready && !failed && <LoadingReading />}

        {ready && part && (<>
        {/* Segmented control */}
        <div className="pw-reading-tabs" style={{
          display: "inline-flex",
          background: "var(--paper-edge)",
          borderRadius: 12,
          padding: 4,
          gap: 2,
          marginBottom: 24,
          maxWidth: "100%",
          flexWrap: "wrap",
        }}>
          {parts.map(({ id, tab }, i) => {
            const on = part.id === id;
            return (
              <button
                key={id}
                aria-label={tab}
                onClick={() => narration.seek(i)}
                style={{
                  fontFamily: "var(--font-display)",
                  fontWeight: on ? 600 : 500,
                  fontSize: 14,
                  letterSpacing: ".01em",
                  padding: "11px 14px",
                  borderRadius: 9,
                  border: "none",
                  cursor: "pointer",
                  background: on ? "var(--ink)" : "transparent",
                  color: on ? "var(--bone)" : "var(--ink-500)",
                  transition: "background 0.18s, color 0.18s",
                  whiteSpace: "nowrap",
                }}
              >
                {parts.length > 3 ? tab.replace("First Reading", "1st reading").replace("Second Reading", "2nd reading") : tab}
              </button>
            );
          })}
        </div>

        {/* Audio player — listen to the Mass */}
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, maxWidth: 700, marginBottom: 28 }}>
          <ListenButton narration={narration} label="Listen" />
          <TextSizeButtons />
        </div>

        <ReadingText part={part} narration={narration} />
        </>)}
      </div>

      {/* Right sidebar */}
      <div className="pw-readings-aside" style={{
        width: 300,
        flexShrink: 0,
        borderLeft: "1px solid var(--stone-200)",
        padding: "40px 28px",
        display: "flex",
        flexDirection: "column",
        gap: 0,
        minHeight: "100%",
        background: "var(--bone-raised)",
        position: "relative",
        overflow: "hidden",
      }}>
        {/* Ambient texture */}
        <div style={{ position: "absolute", bottom: -40, right: -40, pointerEvents: "none", zIndex: 0 }}>
          <Illustration name="section-daily-mass" size={240} invertOnDark opacity={0.35} />
        </div>

        {/* Also Today */}
        <div>
          <div style={{
            fontFamily: "var(--font-display)",
            fontWeight: 600,
            fontSize: 13,
            letterSpacing: ".02em",
            color: "var(--stone-400)",
            marginBottom: 18,
          }}>
            {isToday ? "Also today" : "Also in Ora"}
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>
            {ALSO_TODAY.map((item, i) => {
              const Tag = (item.href ? "a" : "button") as React.ElementType;
              // The saint follows the day whose readings are open.
              const href = item.href === "/saints" && day && !isToday ? `/saints?date=${day}` : item.href;
              return (
              <Tag
                key={i}
                {...(href ? { href } : {})}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                  padding: "13px 0",
                  background: "none",
                  border: "none",
                  borderBottom: i < ALSO_TODAY.length - 1 ? "1px solid var(--stone-200)" : "none",
                  cursor: "pointer",
                  textAlign: "left",
                  width: "100%",
                  color: "var(--ink)",
                  textDecoration: "none",
                }}
              >
                <span style={{
                  width: 36,
                  height: 36,
                  borderRadius: "50%",
                  background: "var(--gold-faint)",
                  color: "var(--gold-deep)",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}>
                  {item.icon}
                </span>
                <div>
                  <div style={{ fontFamily: "var(--font-body)", fontWeight: 600, fontSize: 15, color: "var(--ink)", lineHeight: 1.2 }}>
                    {item.label}
                  </div>
                  <div style={{ fontFamily: "var(--font-body)", fontSize: 13, color: "var(--stone-400)", marginTop: 2 }}>
                    {item.sub}
                  </div>
                </div>
              </Tag>
              );
            })}
          </div>
        </div>

        <div style={{ height: 1, background: "var(--stone-200)", margin: "28px 0" }} />

        {/* Reflect section */}
        <div>
          <div style={{
            fontFamily: "var(--font-display)",
            fontWeight: 600,
            fontSize: 13,
            letterSpacing: ".02em",
            color: "var(--stone-400)",
            marginBottom: 16,
          }}>
            Reflect
          </div>

          <div style={{
            fontFamily: "var(--font-body)",
            fontStyle: "italic",
            fontSize: 16,
            lineHeight: 1.62,
            color: "var(--ink-700)",
          }}>
            {ready && part && data ? data.reflect[part.section] : "\u00a0"}
          </div>
        </div>

        <div style={{ height: 1, background: "var(--stone-200)", margin: "28px 0" }} />

        {/* Lectionary note */}
        <div>
          <div style={{
            fontFamily: "var(--font-display)",
            fontWeight: 600,
            fontSize: 13,
            letterSpacing: ".02em",
            color: "var(--stone-400)",
            marginBottom: 10,
          }}>
            Lectionary
          </div>
          <div style={{
            fontFamily: "var(--font-body)",
            fontSize: 13,
            color: "var(--stone-400)",
            lineHeight: 1.6,
          }}>
            {readingDay ? fromISO(readingDay).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "\u00a0"}
            {vigil && " · Vigil Mass"}
            {ready && data?.source && <><br /><span style={{ fontStyle: "italic", fontSize: 13 }}>{data.source}</span></>}
          </div>
        </div>

      </div>
    </div>
  );
}
