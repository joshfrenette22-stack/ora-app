"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Divider, Ic } from "@/components/Missal";
import { SpokenText, useNarration, useRegisterNarration, wordHandler, type Narration, type NarrationSegment } from "@/components/PrayerPlayer";
import { countWords } from "@/lib/words";
import { readingSpeech } from "@/lib/narration";
import type { DailyReadings, MassPart } from "@/lib/readings";
import { fromISO, localDateISO, shiftISO } from "@/lib/clientDate";
import { markPrayed } from "@/lib/journey";
import { DayNav } from "@/components/DayNav";
import { Segmented } from "@/components/Segmented";
import { ListenRow, LoadFailed, Mark, Opening } from "./parts";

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

// With four tabs in the row there is room for one word each (design/boards/Masses.html).
const SHORT: Record<string, string> = { "First Reading": "First", "Second Reading": "Second" };

// The button at the foot of a reading that turns to the next one.
const NEXT: Record<string, string> = { Psalm: "The Psalm", "Second Reading": "The Second Reading", Gospel: "The Gospel" };

// "1 Jn 2:18-21" is printed with a proper dash between the verses.
const dashed = (cite: string) => cite.replace(/(\d)-(\d)/g, "$1–$2");

const TEXT: React.CSSProperties = { fontSize: 21, lineHeight: 1.45 };

// One reading, laid out as it is proclaimed, with the spoken word marked.
function ReadingText({ part, narration, reflect }: { part: MassPart; narration: Narration; reflect?: string }) {
  const reading = part.reading;
  const isPsalm = part.section === "psalm";

  // Word bookkeeping: the spoken segment reads
  // "<title>. <greeting> <intro> <refrain> <body> <acclamation>", so each block
  // starts where the blocks above it end. Keep these in step with `segments`.
  const speaking = narration.status !== "idle" && narration.current?.id === part.id;
  const titleWords = countWords(reading.title);
  const greetingWords = reading.greeting ? countWords(reading.greeting.say) : 0;
  const introWords = reading.intro ? countWords(reading.intro) : 0;
  const refrain = isPsalm ? reading.refrain : undefined;
  const refrainWords = refrain ? countWords(refrain) : 0;
  const greetingOffset = titleWords;
  const introOffset = greetingOffset + greetingWords;
  const refrainOffset = introOffset + introWords;
  const bodyOffset = refrainOffset + refrainWords;
  const acclamationOffset = bodyOffset + countWords(reading.body);
  const spoken = { active: speaking, wordIndex: narration.wordIndex, onWord: wordHandler(narration, part.id) };

  return (
    <article aria-label={reading.title} style={{ display: "flex", flexDirection: "column", gap: isPsalm ? 12 : 10 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", columnGap: 10 }}>
        <h2 className="h2"><SpokenText as="span" text={reading.title} {...spoken} /></h2>
        <span className="red" style={{ fontWeight: 600 }}>{dashed(reading.cite)}</span>
      </div>

      {/* The dialogue that opens the reading: the Gospel is greeted first
          ("The Lord be with you.") and then announced; the other readings are
          only announced. The psalm has neither: it is the people's response
          to the first reading, not a reading itself. */}
      {reading.greeting && (
        <p>
          <Mark /> <SpokenText as="span" text={reading.greeting.say} {...spoken} wordOffset={greetingOffset} /><br />
          <Mark r /> <strong style={{ fontWeight: 600 }}>{reading.greeting.reply}</strong>
        </p>
      )}
      {reading.intro && (reading.introReply ? (
        <p>
          <Mark /> <SpokenText as="span" text={reading.intro} {...spoken} wordOffset={introOffset} /><br />
          <Mark r /> <strong style={{ fontWeight: 600 }}>{reading.introReply}</strong>
        </p>
      ) : (
        <SpokenText as="p" className="rub" text={reading.intro} {...spoken} wordOffset={introOffset} />
      ))}

      {refrain && (
        <p style={{ fontSize: 21 }}>
          <Mark r /> <strong style={{ fontWeight: 600 }}><SpokenText as="span" text={refrain} {...spoken} wordOffset={refrainOffset} /></strong>
        </p>
      )}

      {isPsalm ? (
        <SpokenText as="p" text={reading.body} {...spoken} wordOffset={bodyOffset} style={{ ...TEXT, paddingLeft: 30 }} />
      ) : (
        <SpokenText as="p" className="drop" text={reading.body} {...spoken} wordOffset={bodyOffset} style={{ ...TEXT, textAlign: "justify", hyphens: "auto" }} />
      )}

      {/* The refrain is answered again when the psalm ends. */}
      {refrain && <p style={{ fontSize: 21 }}><Mark r /> <strong style={{ fontWeight: 600 }}>{refrain}</strong></p>}

      {/* Closing acclamation: again, none after the psalm. */}
      {reading.acclamation && (
        <p style={{ marginTop: 6 }}>
          {reading.acclamation.say && <><Mark /> <SpokenText as="span" text={reading.acclamation.say} {...spoken} wordOffset={acclamationOffset} /><br /></>}
          <Mark r /> <strong style={{ fontWeight: 600 }}>{reading.acclamation.reply}</strong>
        </p>
      )}

      {reflect && <p className="rub">{reflect}</p>}
    </article>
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
  useRegisterNarration(narration, "The Readings", false, "section-daily-mass");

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

  const at = part ? parts.indexOf(part) : -1;
  const next = at >= 0 ? parts[at + 1] : undefined;
  const topRef = useRef<HTMLDivElement | null>(null);
  const christmas = !!data?.masses && data.masses.length === 4 && /Christmas|Nativity of the Lord/.test(data.liturgical.name);

  return (
    <div className="gut" style={{ maxWidth: 640, margin: "0 auto", padding: "18px 22px 28px", display: "flex", flexDirection: "column", gap: 18 }}>
      <DayNav
        small={day ? `${fromISO(day).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}${isToday ? " · Today" : ""}` : "\u00a0"}
        title={(sameDay && data?.liturgical.name) || "\u00a0"}
        before="The day before"
        after="The day after"
        onBefore={() => day && go(shiftISO(day, -1))}
        onAfter={() => day && go(shiftISO(day, 1))}
      />
      {day && !isToday && (
        <button type="button" className="rub" onClick={() => go(localDateISO())}
          style={{ minHeight: 44, alignSelf: "center", marginTop: -14, padding: "0 12px", border: 0, background: "none", textDecoration: "underline", textUnderlineOffset: 3 }}>
          Back to today
        </button>
      )}

      {/* Saturday: the Saturday weekday Mass or the anticipated Sunday (vigil) Mass */}
      {isSaturday && (
        <Segmented
          label="Which Mass" value={vigil}
          onChange={(v) => { narration.reset(0); setVigil(v); setMass(null); }}
          options={[[false, "Saturday"], [true, "Sunday Vigil"]]}
        />
      )}

      {/* Days with more than one Mass, or a choice of readings */}
      {sameDay && data?.masses && (
        <>
          {christmas && <p className="rub" style={{ textAlign: "center", marginTop: -10 }}>Christmas has four Masses. Choose the one you are at.</p>}
          <Segmented
            label="Which Mass" value={mass ?? data.mass ?? ""} onChange={setMass}
            options={data.masses.map(({ key, label }) => [key, label] as const)}
            columns={data.masses.every((m) => m.label.length <= 6) ? data.masses.length : Math.min(2, data.masses.length)}
          />
        </>
      )}

      {failed && (
        <LoadFailed onRetry={() => { setFailedUrl(null); setAttempt((n) => n + 1); }}>
          The readings didn’t load. Check your connection and try again.
        </LoadFailed>
      )}
      {!ready && !failed && <Opening />}

      {ready && part && data && (<>
        <div ref={topRef} role="tablist" aria-label="The readings"
          style={{ scrollMarginTop: 12, display: "flex", borderBottom: "1px solid var(--edge)", ...(parts.length === 4 ? { justifyContent: "space-between" } : parts.length < 4 ? { justifyContent: "center", columnGap: "min(26px, 4.5vw)" } : { columnGap: 18 }) }}>
          {parts.map(({ id, tab }, i) => {
            const on = part.id === id;
            return (
              <button key={id} type="button" role="tab" aria-selected={on} aria-label={tab} className={`tab sc${on ? " on" : ""}`}
                onClick={() => narration.seek(i)} style={{ fontSize: parts.length < 4 ? 19 : 17.5, marginBottom: -1 }}>
                {parts.length === 4 ? SHORT[tab] ?? tab : tab}
              </button>
            );
          })}
        </div>

        <ListenRow narration={narration} tour="listen" />

        <ReadingText part={part} narration={narration} reflect={data.reflect[part.section]} />

        <Divider />
        {next && (
          <button type="button" className="btn btn2"
            onClick={() => { narration.seek(at + 1); topRef.current?.scrollIntoView({ block: "start" }); }}>
            {NEXT[next.tab] ?? next.tab} <Ic name="fwd" size={16} />
          </button>
        )}

        {data.source && <p className="soft" style={{ fontSize: 15.5, fontStyle: "italic", textAlign: "center" }}>{data.source}</p>}
      </>)}
    </div>
  );
}
