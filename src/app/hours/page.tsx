"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Divider, Plate, Tick } from "@/components/Missal";
import { DayNav, LitDot } from "@/components/DayNav";
import { SpokenText, useNarration, useRegisterNarration, wordHandler, type NarrationSegment } from "@/components/PrayerPlayer";
import { countWords } from "@/lib/words";
import { PART_REST, hourPartSpeech } from "@/lib/narration";
import { HOUR_KEYS, type HourBlock, type HourOfDay, type HourPart } from "@/lib/hoursTypes";
import { fromISO, localDateISO, shiftISO } from "@/lib/clientDate";
import { markPrayed } from "@/lib/journey";
import { HOURS, currentHourName as getCurrentHour } from "@/data/content";
import { moodOfHour } from "@/lib/moods";
import { HOUR_ART } from "@/lib/illustrations";
import { ListenRow, LoadFailed, Mark, Opening } from "../readings/parts";

type HourName = typeof HOURS[number]["name"];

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
  const withInvitatory = !!data?.invitatory && first === selected;
  // The Invitatory takes the place of the usual opening.
  const parts = useMemo(
    () => (!data ? NO_PARTS : withInvitatory ? [...data.invitatory!, ...data.parts.slice(1)] : data.parts),
    [data, withInvitatory],
  );

  const segments = useMemo<NarrationSegment[]>(
    () => parts.map((p, i) => ({ id: `${key}-${i}`, label: p.label, text: hourPartSpeech(p), rest: PART_REST })),
    [parts, key],
  );

  const narration = useNarration({
    segments,
    onSegmentChange: setActivePart,
    onComplete: () => markPrayed("hours"),
    storageKey: key ? `hours:${key}${withInvitatory ? "/invitatory" : ""}` : undefined,
  });
  useRegisterNarration(narration, hour.name, false, HOUR_ART[hour.name], date ? moodOfHour(HOUR_KEYS[selected], date) : undefined);

  // Another hour, another day, or adding the Invitatory starts from the beginning
  // (reset() clears the highlight via onSegmentChange).
  useEffect(() => {
    narration.reset(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, withInvitatory]);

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

  const nowHour = getCurrentHour();
  // Put right after mount, with the date: the server may be in another time zone.
  const nowToday = isToday ? nowHour : null;
  const listed = isToday || !shown ? "The Hours today" : `The Hours on ${shown.toLocaleDateString("en-US", { month: "long", day: "numeric" })}`;

  return (
    <div ref={topRef} className="gut" style={{ scrollMarginTop: 120, maxWidth: 640, margin: "0 auto", padding: "18px 22px 28px", display: "flex", flexDirection: "column", gap: 18 }}>

      <DayNav
        small={shown ? `${shown.toLocaleDateString("en-US", { weekday: "long" })}${isToday ? " · Today" : ""}` : " "}
        title={shown ? shown.toLocaleDateString("en-US", { month: "long", day: "numeric" }) : " "}
        before="The day before" after="The day after" onBefore={() => go(-1)} onAfter={() => go(1)}
      />

      {/* The ruled box: the hour that is open and the day it belongs to */}
      <section className="box">
        {/* With very large text on a narrow phone the plate moves under the words. */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 14, alignItems: "center", padding: 12 }}>
          <div style={{ flex: "1 1 120px", minWidth: 0 }}>
            <div className="rub" style={{ fontSize: 16.5 }}>{isNow ? `Now · ${hour.time}` : hour.time}</div>
            <h2 className="h2" style={{ fontSize: 27 }}>{hour.name}</h2>
            <p>{data && data.title !== hour.name ? data.title : hour.en}</p>
            <p className="soft" style={{ fontSize: 16.5, marginTop: 6, minHeight: 23, display: "flex", gap: 8, alignItems: "baseline" }}>
              {data && <><LitDot color={data.color} /><span>{data.name}</span></>}
            </p>
          </div>
          <Plate name={selected === "Compline" ? "compline" : "lectern"} width={76} height={106} />
        </div>
      </section>

      {data ? (
        <>
          <p className="soft" style={{ fontSize: 16.5, fontStyle: "italic", marginTop: -8 }}>
            {[...new Set([data.rank, data.label, data.hour !== "night" && `Week ${data.psalterWeek} of the psalms`])].filter(Boolean).join(" · ")}
          </p>
          {data.note && <p className="rub">{data.note}</p>}
          {data.optional.length > 0 && (
            <p className="rub">You may also remember {listOf(data.optional.map((n) => (/^Saturday/.test(n) ? "Our Lady" : n)))} today. The prayers here are the weekday&rsquo;s own.</p>
          )}
          {data.invitatory && (
            <button
              type="button" role="checkbox" aria-checked={withInvitatory}
              onClick={() => setFirst(withInvitatory ? null : (selected as "Lauds" | "Office of Readings"))}
              style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44, padding: 0, border: 0, background: "none", textAlign: "left", fontSize: "inherit", lineHeight: 1.25 }}
            >
              <Tick on={withInvitatory} />
              My first prayer today: begin with Psalm 95
            </button>
          )}

          <ListenRow narration={narration} />

          <article style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {parts.map((p, i) => (
              <HourPartView
                key={`${key}-${i}`}
                part={p}
                speaking={i === activePart && narration.status !== "idle"}
                wordIndex={narration.wordIndex}
                onWord={wordHandler(narration, i)}
              />
            ))}
          </article>
        </>
      ) : failed && failed === key ? (
        <LoadFailed onRetry={() => { setFailed(null); setAttempt((n) => n + 1); }}>
          This hour couldn&rsquo;t be loaded. Check your connection and try again.
        </LoadFailed>
      ) : (
        <Opening />
      )}

      <Divider />

      {/* The other hours of the day (design/boards/HoursList.html) */}
      <figure style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
        <Plate name="lectern" width={190} height={190} alt="Engraving of an open book on a lectern before the rising sun" />
        <figcaption className="rub" style={{ fontSize: 17, textAlign: "center" }}>Seven times a day I praise thee</figcaption>
      </figure>

      <section>
        <div className="hr"><h2 className="caps" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>{listed}</h2></div>
        <div style={{ marginTop: 8, borderBottom: "1px solid var(--edge)" }}>
          {HOURS.map((h) => {
            const on = h.name === selected;
            const time = h.time.replace(/ (AM|PM)$/, (m) => m.toLowerCase());
            return (
              <button
                key={h.name} type="button" onClick={() => pickHour(h.name)} aria-pressed={on}
                style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 8, width: "100%", minHeight: 62, padding: "10px 0", border: 0, borderTop: "1px solid var(--edge)", background: "none", textAlign: "left", fontSize: "inherit", lineHeight: "inherit", color: on ? "var(--red)" : "var(--ink)" }}
              >
                <span style={{ whiteSpace: "normal", minWidth: 0 }}>
                  <span className="sc" style={{ display: "block", fontSize: 23, fontWeight: on ? 700 : 500, lineHeight: 1.15 }}>{h.name}</span>
                  <span className={on ? undefined : "soft"} style={{ fontSize: 17, fontStyle: "italic" }}>{h.en}</span>
                </span>
                <span className="lead" aria-hidden="true" />
                <span className="sc" style={{ fontSize: 18, marginLeft: "auto" }}>{h.name === nowToday ? `Now · ${time}` : time}</span>
              </button>
            );
          })}
        </div>
      </section>

      <AboutTheTexts />
    </div>
  );
}

/** "A", "A or B", "A, B or C". */
function listOf(names: string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} or ${names.at(-1)}`;
}

// ── A single part of the hour ─────────────────────────────────────────────────

type Placed = HourBlock & { at: number };

/** Where each block starts among the words read aloud: the part is read as one
 *  passage, so each block starts where the one before ended. */
function place(blocks: HourBlock[]): Placed[] {
  return blocks.reduce<{ at: number; out: Placed[] }>(
    ({ at, out }, b) => ({ at: b.silent ? at : at + countWords(b.text), out: [...out, { ...b, at }] }),
    { at: 0, out: [] },
  ).out;
}

/** Blocks that are set together: a run of versicles and responses is one grid, and
 *  a short answer after a prayer ("Alleluia.") closes its paragraph. */
function gather(blocks: Placed[], rubricLead: boolean): Placed[][] {
  return blocks.reduce<Placed[][]>((groups, b) => {
    const last = groups.at(-1);
    const said = (x: Placed) => x.style === "answer" || (x.style === "lead" && !rubricLead);
    const joins = !!last && said(b) && (said(last[0]) || (b.style === "answer" && last.length === 1 && last[0].style === "prose"));
    return joins ? [...groups.slice(0, -1), [...last, b]] : [...groups, [b]];
  }, []);
}

const DROP = new Set(["Examination of Conscience", "Reading", "First Reading", "Second Reading"]);

function HourPartView({ part, speaking, wordIndex, onWord }: { part: HourPart; speaking: boolean; wordIndex: number; onWord?: (word: number) => void }) {
  // "Psalm 23" says it all; "Canticle of Mary" needs its reference beside it.
  const heading = part.label === "Psalm" && part.ref ? part.ref : part.label;
  const sub = part.label === "Psalm" ? undefined : part.ref;
  const plain = part.label === "Glory Be" || part.label === "Opening" || part.label === "Closing" || part.label === "Blessing";
  // Hymns keep their stanzas; psalms and canticles are set verse by verse.
  const stanzas = part.label === "Hymn" || part.label === "Antiphon of Our Lady";
  // The words that open the examination are a direction, not a versicle.
  const rubricLead = part.label === "Examination of Conscience";
  const placed = place(part.blocks);
  const groups = gather(placed, rubricLead);
  // The red initial stands at the head of a reading, on its first paragraph only.
  const initial = DROP.has(part.label) ? placed.find((b) => b.style === "prose") : undefined;
  const spokenFor = (b: Placed) => ({
    text: b.text, active: speaking && !b.silent, wordIndex, wordOffset: b.at,
    onWord: b.silent ? undefined : onWord,
  });

  return (
    <div
      role="group"
      aria-label={heading}
      aria-current={speaking ? "true" : undefined}
      // The red rule in the margin marks the part being read.
      style={{ display: "flex", flexDirection: "column", gap: 10, marginLeft: -12, paddingLeft: 10, borderLeft: `2px solid ${speaking ? "var(--red)" : "transparent"}` }}
    >
      {!plain && (
        <>
          <div className="hr">
            <h2 className="caps" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>
              {onWord ? (
                <button type="button" aria-label={`Play ${heading}`} onClick={() => onWord(0)}
                  style={{ font: "inherit", textTransform: "inherit", letterSpacing: "inherit", background: "none", border: 0, padding: "10px 0", margin: "-10px 0" }}>
                  {heading}
                </button>
              ) : heading}
            </h2>
          </div>
          {sub && <p className="rub" style={{ textAlign: "center", marginTop: -6 }}>{sub}</p>}
          {part.note && <p className="soft" style={{ fontSize: 16, fontStyle: "italic", lineHeight: 1.3 }}>{part.note}</p>}
        </>
      )}
      {groups.map((group, n) => {
        const b = group[0];
        if (b.style === "prose") {
          return (
            <p key={n} className={b === initial ? "drop" : undefined} style={{ whiteSpace: "pre-line" }}>
              <SpokenText as="span" {...spokenFor(b)} />
              {group.slice(1).map((x, k) => <span key={k}> <SpokenText as="span" className="sc" {...spokenFor(x)} /></span>)}
            </p>
          );
        }
        if (b.style === "lead" && rubricLead) return <SpokenText key={n} className="rub" {...spokenFor(b)} />;
        if (b.style === "lead" || b.style === "answer") {
          return (
            <div key={n} className="vr">
              {group.map((x, k) => (
                <span key={k} style={{ display: "contents" }}>
                  <Mark r={x.style === "answer"} />
                  <SpokenText as="span" {...spokenFor(x)} style={x.style === "answer" ? { fontWeight: 600 } : undefined} />
                </span>
              ))}
            </div>
          );
        }
        if (b.style === "antiphon") return <SpokenText key={n} {...spokenFor(b)} style={{ fontStyle: "italic", fontSize: 20 }} />;
        if (stanzas) return <SpokenText key={n} {...spokenFor(b)} style={{ fontStyle: "italic", fontSize: 20, paddingLeft: 30, whiteSpace: "pre-line" }} />;
        // A psalm or canticle, verse by verse: each line starts where the last one ended.
        const lines = b.text.split("\n");
        const starts = lines.reduce<number[]>((acc, line, v) => [...acc, v ? acc[v - 1] + countWords(lines[v - 1]) : b.at], []);
        return (
          <div key={n} style={{ display: "grid", gap: 8 }}>
            {lines.map((line, v) => <SpokenText key={v} {...spokenFor(b)} text={line} wordOffset={starts[v]} />)}
          </div>
        );
      })}
    </div>
  );
}

/** What follows the official book, and what doesn't. */
function AboutTheTexts() {
  return (
    <details>
      <summary className="rub" style={{ minHeight: 44, display: "inline-flex", alignItems: "center", cursor: "pointer", textDecoration: "underline", textUnderlineOffset: 3 }}>About these texts</summary>
      <div style={{ display: "grid", gap: 12, padding: "6px 0 10px" }}>
        <p>The psalms, canticles, Bible readings and order of each hour follow the Church&rsquo;s Liturgy of the Hours and the calendar for the United States, day by day.</p>
        <p>The wording is not the official English book, which is under copyright. Scripture is the Douay-Rheims Bible. The antiphons, responses and prayers were put into English for Prayer Warrior from the Latin, or come from older books of the Church. The intercessions were written for Prayer Warrior.</p>
        <p>Hymns and second readings are older translations that are free to use. Where one of them, or a prayer, is not the official choice for the day, a note above it says so. A few second readings leave out a line, marked with three dots.</p>
        <p>If you have promised to pray the Office, as priests, deacons and many religious have, please use an approved book.</p>
      </div>
    </details>
  );
}
