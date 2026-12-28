"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Sunrise, Sun, Sunset, Moon, BookOpen } from "lucide-react";
import { Cross, Fleuron } from "@/components/Sacred";
import { SeasonBadge, Kicker, Btn } from "@/components/UI";
import { DayNav, LitDot } from "@/components/DayNav";
import { ListenButton, SpokenText, useNarration, useRegisterNarration, type NarrationSegment } from "@/components/PrayerPlayer";
import { countWords } from "@/lib/words";
import { hourPartSpeech } from "@/lib/narration";
import { HOUR_KEYS, type HourOfDay, type HourPart } from "@/lib/hoursTypes";
import { fromISO, localDateISO, shiftISO } from "@/lib/clientDate";
import { markPrayed } from "@/lib/journey";
import { Illustration } from "@/components/Illustration";
import { HOURS, currentHourName as getCurrentHour } from "@/data/content";
import { HOUR_ART } from "@/lib/illustrations";

type HourName = typeof HOURS[number]["name"];

const HOUR_ICONS: Record<string, typeof Sun> = { sunrise: Sunrise, sun: Sun, sunset: Sunset, moon: Moon, "book-open": BookOpen };

const META: React.CSSProperties = { fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 14, color: "var(--ink-500)", lineHeight: 1.5 };
const BODY: React.CSSProperties = { fontFamily: "var(--font-body)", fontSize: 18, lineHeight: 1.65, color: "var(--ink)", margin: 0 };
const PANEL: React.CSSProperties = { background: "var(--gold-faint)", borderRadius: 12, padding: "12px 16px", fontFamily: "var(--font-body)", fontSize: 15.5, lineHeight: 1.55, color: "var(--ink)", margin: 0 };
const BUTTON: React.CSSProperties = { minHeight: 48, padding: "0 20px", borderRadius: 12, border: "1px solid var(--stone-300)", background: "var(--bone-raised)", color: "var(--ink)", fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 15, cursor: "pointer" };

const NO_PARTS: HourPart[] = [];

/** Night Prayer said after midnight still belongs to the day that has just ended. */
const dayFor = (hour: HourName, now: Date = new Date()) =>
  hour === "Compline" && now.getHours() < 4 ? shiftISO(localDateISO(now), -1) : localDateISO(now);

export default function HoursPage() {
  const [selected, setSelected] = useState<HourName>("Sext");
  // Worked out after mount: the server may be in another time zone.
  const [date, setDate] = useState<string | null>(null);
  // True once someone moves to another day, so that changing the hour stays there.
  const [browsing, setBrowsing] = useState(false);
  const [loaded, setLoaded] = useState<Record<string, HourOfDay>>({});
  const [failed, setFailed] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  // The Invitatory opens the first hour of the day, for most people Morning Prayer.
  const [first, setFirst] = useState<"Lauds" | "Office of Readings" | null>("Lauds");
  const [activePart, setActivePart] = useState(-1);
  const topRef = useRef<HTMLDivElement | null>(null);
  const officeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    // "/hours?hour=night" opens that hour, and "?date=2027-03-26" that day.
    const query = new URLSearchParams(window.location.search);
    const now = HOURS.find((h) => HOUR_KEYS[h.name] === query.get("hour"))?.name ?? getCurrentHour();
    const asked = query.get("date");
    const day = asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? asked : null;
    /* eslint-disable react-hooks/set-state-in-effect */
    setSelected(now);
    setDate(day ?? dayFor(now));
    setBrowsing(!!day);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const key = date ? `${date}/${HOUR_KEYS[selected]}` : null;
  const data = key ? loaded[key] : undefined;
  const missing = !!key && !data;
  useEffect(() => {
    if (!key || !missing) return;
    let alive = true;
    const [day, hour] = key.split("/");
    fetch(`/api/hours?date=${day}&hour=${hour}`)
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
      .then((d: HourOfDay) => { if (alive) { setLoaded((prev) => ({ ...prev, [key]: d })); setFailed(null); } })
      .catch(() => { if (alive) setFailed(key); });
    return () => { alive = false; };
  }, [key, missing, attempt]);

  const hour = HOURS.find((h) => h.name === selected) ?? HOURS[3];
  const ActiveIcon = HOUR_ICONS[hour.lucide] ?? Sun;
  const withInvitatory = !!data?.invitatory && first === selected;
  // The Invitatory takes the place of the usual opening.
  const parts = useMemo(
    () => (!data ? NO_PARTS : withInvitatory ? [...data.invitatory!, ...data.parts.slice(1)] : data.parts),
    [data, withInvitatory],
  );

  const segments = useMemo<NarrationSegment[]>(
    () => parts.map((p, i) => ({ id: `${key}-${i}`, label: p.label, text: hourPartSpeech(p) })),
    [parts, key],
  );

  const narration = useNarration({
    segments,
    onSegmentChange: setActivePart,
    onComplete: () => markPrayed("hours"),
    storageKey: key ? `hours:${key}${withInvitatory ? "/invitatory" : ""}` : undefined,
  });
  useRegisterNarration(narration, `Pray ${hour.name} aloud`, false, HOUR_ART[hour.name]);

  // Another hour, another day, or adding the Invitatory starts from the beginning
  // (reset() clears the highlight via onSegmentChange).
  useEffect(() => {
    narration.reset(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, withInvitatory]);

  function pray() {
    officeRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    narration.play(0);
  }

  function pickHour(name: HourName) {
    setSelected(name);
    if (!browsing) setDate(dayFor(name));
    // At once: a smooth scroll loses its way when the new hour's text arrives.
    topRef.current?.scrollIntoView({ block: "start" });
  }

  function go(days: number) {
    if (!date) return;
    const next = shiftISO(date, days);
    setBrowsing(next !== dayFor(selected));
    setDate(next);
  }

  const shown = date ? fromISO(date) : null;
  const isToday = !!date && date === localDateISO();
  const isNow = !!date && selected === getCurrentHour() && date === dayFor(selected);

  return (
    <div ref={topRef} style={{ scrollMarginTop: 120, maxWidth: 560, margin: "0 auto", padding: "24px 16px 64px", display: "flex", flexDirection: "column", gap: 24, position: "relative" }}>

      <DayNav
        small={shown ? `${shown.toLocaleDateString("en-US", { weekday: "long" })}${isToday ? " · Today" : ""}` : " "}
        title={shown ? shown.toLocaleDateString("en-US", { month: "long", day: "numeric" }) : " "}
        before="The day before" after="The day after" onBefore={() => go(-1)} onAfter={() => go(1)}
      />

      {/* Feature card: the selected hour and the day it belongs to */}
      <div className="pw-hours-card" style={{ position: "relative", overflow: "hidden", background: "var(--surface-ink)", borderRadius: 20, padding: "30px 28px 28px", boxShadow: "var(--shadow-lg)", display: "flex", flexDirection: "column", gap: 14 }}>
        <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 70% 30%, rgba(210,107,67,0.14) 0%, transparent 65%)", pointerEvents: "none" }} />
        <div style={{ position: "absolute", right: -30, top: -30, pointerEvents: "none" }}>
          <Illustration name={HOUR_ART[selected] ?? "hours-sext"} size={220} invertOnDark opacity={0.5} />
        </div>

        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", position: "relative" }}>
          <SeasonBadge season="gold" dark>{isNow ? `Now · ${hour.time}` : hour.time}</SeasonBadge>
          <ActiveIcon size={20} strokeWidth={1.4} style={{ color: "var(--gold-bright)", opacity: 0.7 }} />
        </div>

        <div style={{ position: "relative" }}>
          <div className="pw-hour-name" style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 28, color: "#F3EEE2" }}>{hour.name}</div>
          <div style={{ fontFamily: "var(--font-body)", fontSize: 16, color: "var(--gold-bright)", marginTop: 2 }}>{data && data.title !== hour.name ? data.title : hour.en}</div>
        </div>

        <div style={{ position: "relative", minHeight: 48 }}>
          {data && (
            <>
              <div style={{ fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 18, lineHeight: 1.4, color: "#F3EEE2" }}>{data.name}</div>
              <div style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 13.5, color: "var(--gold-bright)", marginTop: 4, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <LitDot color={data.color} />
                {[...new Set([data.rank, data.label])].filter(Boolean).join(" · ")}
              </div>
            </>
          )}
        </div>

        <div style={{ position: "relative", marginTop: 4 }}>
          <Btn variant="primary" icon={<Cross size={14} />} onClick={pray}>Pray {hour.name}</Btn>
        </div>
      </div>

      {/* The hour itself */}
      <div ref={officeRef} style={{ scrollMarginTop: 16 }}>
        {data ? (
          <>
            <div style={{ display: "grid", gap: 14, marginBottom: 22 }}>
              <div style={META}>{data.title}{data.hour !== "night" && ` · Week ${data.psalterWeek} of the psalms`}</div>
              {data.note && <p style={PANEL}>{data.note}</p>}
              {data.optional.length > 0 && (
                <p style={PANEL}>You may also remember {listOf(data.optional.map((n) => (/^Saturday/.test(n) ? "Our Lady" : n)))} today. The prayers here are the weekday&rsquo;s own.</p>
              )}
              {data.invitatory && (
                <label style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44, cursor: "pointer", fontFamily: "var(--font-body)", fontSize: 16.5, color: "var(--ink)" }}>
                  <input
                    type="checkbox" checked={withInvitatory} style={{ width: 22, height: 22, accentColor: "var(--gold-deep)", flexShrink: 0 }}
                    onChange={(e) => setFirst(e.target.checked ? (selected as "Lauds" | "Office of Readings") : null)}
                  />
                  My first prayer today: begin with Psalm 95
                </label>
              )}
              <ListenButton narration={narration} label={`Listen to ${hour.name}`} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {parts.map((p, i) => (
                <HourPartView
                  key={`${key}-${i}`}
                  part={p}
                  speaking={i === activePart && narration.status !== "idle"}
                  wordIndex={narration.wordIndex}
                  onClick={() => narration.seek(i)}
                />
              ))}
            </div>

            <Fleuron width={200} style={{ margin: "28px auto 20px" }} />
            <AboutTheTexts />
          </>
        ) : failed && failed === key ? (
          <div style={{ display: "grid", gap: 14, justifyItems: "start" }}>
            <p style={BODY}>This hour couldn&rsquo;t be loaded. Check your connection and try again.</p>
            <button type="button" style={BUTTON} onClick={() => { setFailed(null); setAttempt((n) => n + 1); }}>Try again</button>
          </div>
        ) : (
          <Skeleton />
        )}
      </div>

      {/* Hours list */}
      <div>
        <Kicker style={{ marginBottom: 12 }}>{isToday || !shown ? "The Hours Today" : `The Hours on ${shown.toLocaleDateString("en-US", { month: "long", day: "numeric" })}`}</Kicker>
        <div className="pw-hours-list" style={{ background: "var(--bone-raised)", border: "1px solid var(--stone-200)", borderRadius: 16, overflow: "hidden", boxShadow: "var(--shadow-sm)" }}>
          {HOURS.map((h, i) => {
            const Icon = HOUR_ICONS[h.lucide] ?? Sun;
            const on = h.name === selected;
            const isLast = i === HOURS.length - 1;
            return (
              <div key={h.name}>
                <button
                  onClick={() => pickHour(h.name)}
                  aria-pressed={on}
                  style={{ display: "flex", alignItems: "center", gap: 14, padding: "16px 20px", width: "100%", border: "none", textAlign: "left", background: on ? "var(--gold-faint)" : "transparent", cursor: "pointer", transition: "background .14s" }}
                >
                  <div style={{ width: 38, height: 38, borderRadius: "50%", background: on ? "var(--gold-faint)" : "var(--stone-100)", display: "grid", placeItems: "center", flexShrink: 0, color: on ? "var(--gold-deep)" : "var(--ink-500)" }}>
                    <Icon size={17} strokeWidth={1.6} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontFamily: "var(--font-body)", fontWeight: 600, fontSize: 20, color: on ? "var(--gold-deep)" : "var(--ink)", lineHeight: 1.2 }}>{h.name}</div>
                    <div style={{ fontFamily: "var(--font-body)", fontSize: 14.5, color: "var(--ink-500)", marginTop: 1 }}>{h.en}</div>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
                    {isToday && h.name === getCurrentHour() && <SeasonBadge season="gold">Now</SeasonBadge>}
                    <span style={{ fontFamily: "var(--font-display)", fontSize: 13.5, fontWeight: 500, color: on ? "var(--gold-deep)" : "var(--ink-500)" }}>{h.time}</span>
                  </div>
                </button>
                {!isLast && <div style={{ height: 1, background: "var(--stone-100)", margin: "0 20px" }} />}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** "A", "A or B", "A, B or C". */
function listOf(names: string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
}

function Skeleton() {
  const bar = (w: string, h = 15) => <div style={{ height: h, width: w, borderRadius: 7, background: "var(--stone-200)" }} />;
  return (
    <div className="pw-shimmer" role="status" aria-label="Loading the hour" style={{ display: "grid", gap: 16 }}>
      {bar("45%")}{bar("60%", 48)}{bar("30%")}{bar("100%")}{bar("96%")}{bar("99%")}{bar("70%")}
    </div>
  );
}

// ── A single part of the hour ─────────────────────────────────────────────────
function HourPartView({ part, speaking, wordIndex, onClick }: { part: HourPart; speaking: boolean; wordIndex: number; onClick: () => void }) {
  // "Psalm 23" says it all; "Canticle of Mary" needs its reference beside it.
  const heading = part.label === "Psalm" && part.ref ? part.ref : part.label;
  const sub = part.label === "Psalm" ? undefined : part.ref;
  const plain = part.label === "Glory Be" || part.label === "Opening" || part.label === "Closing" || part.label === "Blessing";
  // Hymns keep their stanzas; psalms and canticles are set verse by verse.
  const stanzas = part.label === "Hymn" || part.label === "Antiphon of Our Lady";

  // The part is read as one passage, so each block starts where the one before ended.
  let offset = 0;
  const blocks = part.blocks.map((b) => {
    const at = offset;
    if (!b.silent) offset += countWords(b.text);
    return { ...b, at };
  });

  return (
    <div
      onClick={onClick}
      role="button"
      tabIndex={0}
      aria-label={`Play ${heading}`}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } }}
      style={{ padding: "14px 16px", borderRadius: 12, background: speaking ? "var(--gold-faint)" : "transparent", cursor: "pointer", transition: "background .15s", display: "grid", gap: 8 }}
    >
      {!plain && (
        <div style={{ marginBottom: 2 }}>
          <Kicker style={{ fontSize: 14.5 }}>{heading}</Kicker>
          {sub && <div style={{ ...META, fontWeight: 500, marginTop: 2 }}>{sub}</div>}
          {part.note && <div style={{ fontFamily: "var(--font-body)", fontSize: 14.5, lineHeight: 1.5, color: "var(--ink-500)", marginTop: 6 }}>{part.note}</div>}
        </div>
      )}
      {blocks.map(({ style, text, silent, at }, n) => {
        const spoken = { active: speaking && !silent, wordIndex };
        if (style === "antiphon") {
          return <SpokenText key={n} text={text} {...spoken} wordOffset={at} style={{ fontFamily: "var(--font-serif)", fontStyle: "italic", fontSize: 17.5, lineHeight: 1.55, color: "var(--gold-deep)", margin: "2px 0 4px" }} />;
        }
        if (style === "verse" && !stanzas) {
          let start = at;
          return (
            <div key={n} style={{ display: "grid", gap: 9 }}>
              {text.split("\n").map((line, v) => {
                const from = start;
                start += countWords(line);
                return <SpokenText key={v} text={line} {...spoken} wordOffset={from} style={BODY} />;
              })}
            </div>
          );
        }
        if (style === "verse") {
          return <SpokenText key={n} text={text} {...spoken} wordOffset={at} style={{ ...BODY, fontFamily: "var(--font-serif)", fontStyle: "italic", whiteSpace: "pre-line" }} />;
        }
        if (style === "lead" || style === "answer") {
          return (
            <div key={n} style={{ display: "flex", gap: 10, ...BODY, ...(style === "answer" ? { fontWeight: 600 } : {}) }}>
              <span aria-hidden style={{ color: "var(--gold-deep)", flexShrink: 0, width: 18 }}>{style === "lead" ? "℣." : "℟."}</span>
              <SpokenText as="span" text={text} {...spoken} wordOffset={at} />
            </div>
          );
        }
        return <SpokenText key={n} text={text} {...spoken} wordOffset={at} style={{ ...BODY, whiteSpace: "pre-line" }} />;
      })}
    </div>
  );
}

/** What follows the official book, and what doesn't. */
function AboutTheTexts() {
  const p: React.CSSProperties = { ...BODY, fontSize: 16, color: "var(--ink-700)" };
  return (
    <details style={{ border: "1px solid var(--stone-200)", borderRadius: 14, background: "var(--bone-raised)", padding: "4px 18px" }}>
      <summary style={{ minHeight: 44, display: "flex", alignItems: "center", cursor: "pointer", fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 15, color: "var(--ink)" }}>About these texts</summary>
      <div style={{ display: "grid", gap: 12, paddingBottom: 16 }}>
        <p style={p}>The psalms, canticles, Bible readings and order of each hour follow the Church&rsquo;s Liturgy of the Hours and the calendar for the United States, day by day.</p>
        <p style={p}>The wording is not the official English book, which is under copyright. Scripture is the Douay-Rheims Bible. The antiphons, responses and prayers were put into English for Ora from the Latin, or come from older books of the Church. The intercessions were written for Ora.</p>
        <p style={p}>Hymns and second readings are older translations that are free to use. Where one of them, or a prayer, is not the official choice for the day, a note above it says so. A few second readings leave out a line, marked with three dots.</p>
        <p style={p}>If you have promised to pray the Office, as priests, deacons and many religious have, please use an approved book.</p>
      </div>
    </details>
  );
}
