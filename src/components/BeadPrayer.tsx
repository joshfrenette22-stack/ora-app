"use client";

import type { Mood } from "@/lib/moods";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Divider, Ic, Pattee, Plate } from "./Missal";
import { SpokenText, useNarration, useRegisterNarration, wordHandler } from "./PrayerPlayer";
import { useTheme } from "./ThemeProvider";
import { countWords } from "@/lib/words";
import type { BeadLine, BeadStep } from "@/lib/beads";
import type { IllustrationKey } from "@/lib/illustrations";
import type { PlateKey } from "@/lib/plates";
import { getDay, getStreak, markPrayed, type JourneyKey } from "@/lib/journey";
import { getCommunityStats } from "@/lib/prayers";

const ALOUD_KEY = "ora-read-aloud";

/** An engraving and the red line under it. */
export interface BeadPlate { name: PlateKey; width: number; height: number; caption?: string }

/** One of two choices in a ruled bar (design/boards/Rosary.html). */
export function Choice<T extends string | boolean>({ label, value, onChange, options }: {
  label: string;
  value: T;
  onChange: (value: T) => void;
  options: readonly [readonly [T, string], readonly [T, string]];
}) {
  return (
    <div role="group" aria-label={label} style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", border: "1px solid var(--ink)" }}>
      {options.map(([v, text], i) => {
        const on = v === value;
        return (
          <button key={text} type="button" aria-pressed={on} onClick={() => onChange(v)} className="sc"
            style={{ minHeight: 48, padding: "4px 6px", border: 0, borderLeft: i ? "1px solid var(--ink)" : 0, borderRadius: 0, fontSize: 19, lineHeight: 1.1, fontWeight: on ? 600 : 500, background: on ? "var(--ink)" : "transparent", color: on ? "var(--paper)" : "var(--ink)" }}>
            {text}
          </button>
        );
      })}
    </div>
  );
}

/** The lines as they are set on the page: a prayer said by two sides is broken where
 *  the answer begins. The words and their order stay as they are read aloud. */
function setLines(lines: BeadLine[], answers: readonly string[]): BeadLine[] {
  if (lines.length !== 1 || lines[0].a) return lines;
  const { text } = lines[0];
  for (const answer of answers) {
    const i = text.indexOf(answer);
    if (i > 0) return [{ text: text.slice(0, i).trimEnd() }, { a: "℟.", text: text.slice(i) }];
  }
  return lines;
}

/**
 * A prayer on beads, one screen at a time, in silence or read aloud. The place is
 * kept on the phone under `storageKey` until the prayer is finished or begun again.
 * To show another prayer, give the component another `key` along with its steps.
 */
export function BeadPrayer({
  steps, storageKey, name, short = name, plate, about, art, mood, journey = "devotion", options, onBegin, after, doneHref = "/",
  head, label, picture, partName, stopped, listTitle, summary, answers = [],
}: {
  steps: BeadStep[];
  storageKey: string;
  /** As in "the Rosary": used in sentences and by the voice. */
  name: string;
  /** A shorter name for the button that leaves the prayer. */
  short?: string;
  /** The engraving before the prayer begins and when it is finished. */
  plate: BeadPlate;
  /** A few plain words about the prayer, under the engraving. */
  about?: string;
  /** The picture the phone's own player shows. */
  art: IllustrationKey;
  journey?: JourneyKey;
  /** Choices shown before the prayer begins, such as which mysteries. */
  options?: ReactNode;
  onBegin?: () => void;
  /** Shown at the end, under the main button. */
  after?: ReactNode;
  doneHref?: string;
  /** The running head over a step: its name and the red line under it. */
  head: (step: BeadStep, index: number) => [string, string | null];
  /** The small red label over the words. */
  label?: (step: BeadStep, index: number) => string;
  /** An engraving for a step, above its words. */
  picture?: (step: BeadStep, index: number) => BeadPlate | null;
  /** What a part is called in the list of all the prayers. */
  partName?: (step: BeadStep, index: number) => string;
  /** Where the person stopped: a heading and a sentence. */
  stopped?: (step: BeadStep, index: number) => [string, string];
  /** The music that goes with it; by its name when left out. */
  mood?: Mood;
  /** The red line over the list of all the prayers. */
  listTitle?: string;
  /** The red line under "is prayed". */
  summary?: string;
  /** Where the answering half of a prayer begins. */
  answers?: readonly string[];
}) {
  const [view, setView] = useState<"start" | "pray" | "done">("start");
  const [aloud, setAloud] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { setAloud(localStorage.getItem(ALOUD_KEY) === "1"); } catch { /* ignore */ }
  }, []);
  function chooseAloud(on: boolean) {
    setAloud(on);
    try { localStorage.setItem(ALOUD_KEY, on ? "1" : "0"); } catch { /* ignore */ }
  }

  const segments = useMemo(() => steps.map((s, i) => ({ id: String(i), label: `${s.heading ?? s.part} · ${s.title}`, text: s.speech })), [steps]);
  const narration = useNarration({ segments, storageKey, onComplete: finish });
  useRegisterNarration(narration, name, false, art, mood);

  const at = Math.min(narration.index, steps.length - 1);
  const step = steps[at];
  const speaking = narration.status !== "idle";

  function finish() {
    markPrayed(journey);
    setView("done");
  }
  function begin(fromStart: boolean) {
    if (fromStart) narration.stop(); // forgets the kept place
    narration.reset(fromStart ? 0 : at); // so a paused voice doesn't start again in silence
    onBegin?.();
    setView("pray");
    // Started inside the tap itself: iPhones refuse sound that begins any later.
    if (aloud) narration.play(fromStart ? 0 : at);
  }
  function leave() {
    if (speaking) {
      narration.pause(); // keeps the place
      narration.reset(at); // and puts the player away
    }
    setView("start");
  }
  function next() {
    if (at + 1 < steps.length) { narration.seek(at + 1); return; }
    narration.stop(); // also forgets the place
    finish();
  }

  const figure = (
    <figure style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: plate.caption && about ? 6 : 8 }}>
      <Plate name={plate.name} width={plate.width} height={plate.height} style={{ maxWidth: "100%" }} />
      {plate.caption && <figcaption className="rub" style={{ textAlign: "center", fontSize: about ? 17 : 18 }}>{plate.caption}</figcaption>}
    </figure>
  );

  if (view === "pray") {
    // Over the whole screen, so nothing but the prayer is there.
    return createPortal(
      <PrayScreen
        steps={steps} at={at} aloud={aloud || speaking} playing={narration.status === "playing"} loading={narration.loading}
        onWord={wordHandler(narration, at)}
        wordIndex={speaking ? narration.wordIndex : -1} speaking={speaking} name={name} short={short}
        head={head} label={label} picture={picture} partName={partName} listTitle={listTitle} answers={answers}
        onLeave={leave} onNext={next} onGo={narration.seek} onToggle={() => (speaking ? narration.toggle() : narration.play(at))}
      />,
      document.body,
    );
  }

  if (view === "done") {
    return createPortal(<Finished name={name} plate={plate.name} summary={summary} after={after} doneHref={doneHref} />, document.body);
  }

  const [stoppedHead, stoppedText] = at > 0
    ? stopped?.(step, at) ?? [step.heading ?? step.part, `${step.title !== step.heading ? step.title : step.part}.`]
    : ["", ""];
  return (
    <div className="gut" style={{ maxWidth: 520, margin: "0 auto", padding: "18px 22px 28px", display: "flex", flexDirection: "column", gap: 18 }}>
      {at > 0 && (
        <section className="box">
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <div className="caps red">You stopped here</div>
            <h2 className="h2">{stoppedHead}</h2>
            <p>{stoppedText}</p>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" className="btn" style={{ flex: 1.3 }} onClick={() => begin(false)}>Carry on</button>
              <button type="button" className="btn btn2" style={{ flex: 1 }} onClick={() => begin(true)}>Start again</button>
            </div>
          </div>
        </section>
      )}
      {figure}
      {about && <p style={{ textAlign: "center" }}>{about}</p>}
      {options}
      <Choice label="Silent or aloud" value={aloud} onChange={chooseAloud} options={[[false, "In silence"], [true, "Read to me"]]} />
      {at === 0 && <button type="button" className="btn" onClick={() => begin(true)}>Begin</button>}
    </div>
  );
}

/** The running head of a page that covers the whole screen. */
function Head({ title, sub, left, right }: { title: string; sub: string | null; left: ReactNode; right: ReactNode }) {
  return (
    <div style={{ padding: "calc(10px + env(safe-area-inset-top, 0px)) 10px 0", flexShrink: 0 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 48 }}>
        {left}
        <div style={{ textAlign: "center", minWidth: 0 }}>
          <h1 className="sc" style={{ margin: 0, fontSize: 19, fontWeight: 600, lineHeight: 1.15 }}>{title}</h1>
          {sub && <div className="rub" style={{ fontSize: 14, lineHeight: 1.1 }}>{sub}</div>}
        </div>
        {right}
      </div>
      <div className="rule2" style={{ margin: "6px 12px 0" }} />
    </div>
  );
}

/** The whole-screen page: the app's text size is applied inside it (globals.css). */
const SCREEN: CSSProperties = { padding: 0, gap: 0, maxWidth: 600 };
const BOTTOM = "calc(22px + env(safe-area-inset-bottom, 0px))";

/** How tall the screen is in the page's own measure, which grows with the text size. */
function useRoom(): number {
  const { textSize } = useTheme();
  const [height, setHeight] = useState(() => window.innerHeight);
  useEffect(() => {
    const read = () => setHeight(window.innerHeight);
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return height / textSize;
}

function PrayScreen({ steps, at, aloud, playing, loading, speaking, wordIndex, name, short, head, label, picture, partName, listTitle, answers, onLeave, onNext, onGo, onToggle, onWord }: {
  steps: BeadStep[];
  at: number;
  aloud: boolean;
  playing: boolean;
  loading: boolean;
  speaking: boolean;
  wordIndex: number;
  name: string;
  short: string;
  head: (step: BeadStep, index: number) => [string, string | null];
  label?: (step: BeadStep, index: number) => string;
  picture?: (step: BeadStep, index: number) => BeadPlate | null;
  partName?: (step: BeadStep, index: number) => string;
  listTitle?: string;
  answers: readonly string[];
  onLeave: () => void;
  onNext: () => void;
  onGo: (i: number) => void;
  onToggle: () => void;
  onWord?: (word: number) => void;
}) {
  const step = steps[at];
  const first = steps.findIndex((s) => s.group === step.group);
  const row = steps.filter((s) => s.group === step.group);
  // The first step of each part, for the list of all the prayers.
  const parts = useMemo(() => steps.map((s, i) => ({ s, i })).filter(({ s, i }) => steps[i - 1]?.group !== s.group), [steps]);
  const [list, setList] = useState(false);

  const nextRef = useRef<HTMLButtonElement>(null);
  const hereRef = useRef<HTMLButtonElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (list) {
      hereRef.current?.scrollIntoView({ block: "center" });
      hereRef.current?.focus({ preventScroll: true });
    } else {
      nextRef.current?.focus({ preventScroll: true });
    }
  }, [list]);
  // A new prayer opens at its first words. On the smallest phones the page scrolls, not the box.
  useEffect(() => { wordsRef.current?.scrollTo(0, 0); pageRef.current?.scrollTo(0, 0); }, [at]);

  // Under 720 tall the plate shrinks; under 600 it steps aside. The words keep their size.
  const room = useRoom();
  const plate = room > 600 ? picture?.(step, at) ?? null : null;
  const small = room <= 720;
  // With the largest words on the smallest phone the page itself scrolls, so the box is never a slit.
  const tight = room < 480;

  const lines = setLines(step.lines, answers);
  // Where each line starts in the words read aloud.
  const offsets = lines.map((_, i) => lines.slice(0, i).reduce((n, l) => n + countWords(l.text), step.speechOffset));
  const [title, sub] = head(step, at);
  const tag = label?.(step, at) ?? step.title;
  // Short prayers are set a little larger; a long one scrolls inside the box.
  const size = lines.reduce((n, l) => n + l.text.length, 0) < 110 ? 25 : 22;
  const note = step.note && steps[at - 1]?.note !== step.note ? step.note : null;

  if (list) {
    const partOf = (s: BeadStep, i: number) => partName?.(s, i) ?? (s.heading && s.heading !== s.title ? s.heading : s.part);
    return (
      <section className="pw-pray" aria-label="All the prayers" onKeyDown={(e) => { if (e.key === "Escape") setList(false); }}>
        <div className="pw-pray-in" style={SCREEN}>
          <Head title="All the Prayers" sub={listTitle ?? null}
            left={<button type="button" className="ib" aria-label="Close" onClick={() => setList(false)}><Ic name="x" /></button>}
            right={<span style={{ width: 44 }} />} />
          <div className="gut" style={{ flex: 1, minHeight: 0, padding: `18px 22px ${BOTTOM}`, display: "flex", flexDirection: "column", gap: 14 }}>
            <p className="rub">Tap a part to go there.</p>
            <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
              <div style={{ borderBottom: "1px solid var(--edge)" }}>
                {parts.map(({ s, i }) => {
                  const here = i === first, past = i < first;
                  return (
                    <button key={i} ref={here ? hereRef : undefined} type="button" aria-current={here ? "step" : undefined}
                      onClick={() => { onGo(i); setList(false); }}
                      style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 64, padding: "8px 0", border: 0, borderTop: "1px solid var(--edge)", borderRadius: 0, background: "none", textAlign: "left", font: "inherit", color: here ? "var(--red)" : "var(--ink)" }}>
                      <span className="ck" style={{ borderRadius: "50%" }} aria-hidden="true">{past && <Pattee size={12} />}</span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ display: "block", fontSize: 21, fontWeight: here ? 600 : 500, lineHeight: 1.2 }}>{partOf(s, i)}</span>
                        {past && <span className="soft" style={{ fontStyle: "italic", fontSize: 16.5 }}>prayed</span>}
                        {here && <span style={{ fontStyle: "italic", fontSize: 16.5 }}>{step.title}</span>}
                      </span>
                      {here && <Ic name="fwd" size={18} />}
                    </button>
                  );
                })}
              </div>
            </div>
            <button type="button" className="btn btn2" style={{ flexShrink: 0 }} onClick={onLeave}>Leave {short}</button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="pw-pray fx" aria-label={name} onKeyDown={(e) => { if (e.key === "Escape") onLeave(); }}>
      <div className="pw-pray-in" style={SCREEN}>
        <Head title={title} sub={sub}
          left={<button type="button" className="ib" aria-label="Close and keep my place" onClick={onLeave}><Ic name="x" /></button>}
          right={<button type="button" className="ib" aria-label="All the prayers" onClick={() => setList(true)}><Ic name="list" /></button>} />
        <div ref={pageRef} className="gut" style={{ flex: 1, minHeight: 0, padding: `16px 22px ${BOTTOM}`, display: "flex", flexDirection: "column", gap: 14, overflowY: tight ? "auto" : undefined }}>
          {plate && (
            <figure style={{ margin: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 6, flexShrink: 0 }}>
              <Plate name={plate.name} width={small ? "auto" : plate.width} height={small ? 104 : plate.height} style={small ? { aspectRatio: "3 / 4" } : undefined} />
              {plate.caption && !small && <figcaption className="rub" style={{ fontSize: 17, textAlign: "center" }}>{plate.caption}</figcaption>}
            </figure>
          )}

          <div className="box" style={{ flex: tight ? "none" : 1, minHeight: 0, display: "flex" }}>
            <div ref={wordsRef} aria-live={aloud ? "off" : "polite"} style={{ flex: 1, minWidth: 0, overflowY: tight ? "visible" : "auto", display: "flex", flexDirection: "column", padding: "14px 16px" }}>
              {/* Short prayers sit in the middle; long ones scroll inside the box. */}
              <div style={{ margin: "auto 0", display: "flex", flexDirection: "column", gap: 6 }}>
                {tag !== title && tag !== sub && <div className="caps red">{tag}</div>}
                {note && <p className="rub" style={{ fontSize: 17, lineHeight: 1.3 }}>{note}</p>}
                {lines.map((l, i) => (
                  <p key={i} className={i === 0 && !l.a && l.text.length >= 36 ? "drop" : undefined}
                    style={{ display: "flow-root" /* holds the red initial */, paddingBottom: i === 0 && lines.length > 1 ? (l.text.length < 60 ? 20 : 6) : 0, fontSize: size, lineHeight: 1.34, fontWeight: l.a === "℟." ? 600 : undefined }}>
                    {l.a && <><span className="red">{l.a}</span>{" "}</>}
                    <SpokenText as="span" text={l.text} active={speaking} wordIndex={wordIndex} wordOffset={offsets[i]} onWord={onWord} />
                  </p>
                ))}
              </div>
            </div>
          </div>

          {row.length > 1 && (
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", flexShrink: 0, margin: "-12px 0" }}>
              {row.map((s, i) => {
                const here = first + i === at, past = first + i < at;
                const d = s.large ? 20 : 14;
                return (
                  <button key={i} type="button" onClick={() => onGo(first + i)} aria-label={s.title} aria-current={here ? "step" : undefined}
                    style={{ flex: "1 0 16px", minWidth: 0, height: 44, padding: 0, border: 0, background: "transparent", display: "grid", placeItems: "center" }}>
                    <span style={{
                      width: d, height: d, borderRadius: "50%",
                      ...(past ? { background: "var(--red)" }
                        : here ? { border: "2.5px solid var(--red)", boxShadow: "0 0 0 3px var(--paper),0 0 0 4px var(--red)" }
                        : { border: "1.5px solid var(--ink)" }),
                    }} />
                  </button>
                );
              })}
            </div>
          )}

          <div style={{ display: "flex", gap: 10, flexShrink: 0 }}>
            <button type="button" className="btn btn2" aria-label="The prayer before" disabled={at === 0} onClick={() => onGo(at - 1)} style={{ width: 60, padding: 0, flexShrink: 0 }}>
              <Ic name="back" size={20} />
            </button>
            {aloud && (
              <button type="button" className="btn btn2" aria-label={playing ? (loading ? "One moment" : "Pause") : "Read to me"} aria-busy={loading} onClick={onToggle} style={{ width: 60, padding: 0, flexShrink: 0 }}>
                <Ic name={playing ? "pause" : "play"} size={20} />
              </button>
            )}
            <button ref={nextRef} type="button" className="btn" style={{ flex: 1, minHeight: 56, fontSize: 18 }} onClick={onNext}>{at + 1 < steps.length ? "Next" : "Amen"}</button>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The page shown when the prayer is finished (design/boards/Finished.html). */
function Finished({ name, plate, summary, after, doneHref }: { name: string; plate: PlateKey; summary?: string; after?: ReactNode; doneHref: string }) {
  // Kept on the phone, so read once the page is there.
  const [day, setDay] = useState<{ date: string; streak: number; done: number } | null>(null);
  const [together, setTogether] = useState<number | null>(null);
  const doneRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDay({
      date: new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }),
      streak: getStreak(),
      done: getDay().done.length,
    });
    doneRef.current?.focus({ preventScroll: true });
    getCommunityStats().then((s) => setTogether(s.prayers || null)).catch(() => {});
  }, []);
  const room = useRoom();

  return (
    <section className="pw-pray fx" aria-label={`${name}: finished`}>
      <div className="pw-pray-in" style={{ ...SCREEN, padding: "calc(16px + env(safe-area-inset-top, 0px)) 16px calc(16px + env(safe-area-inset-bottom, 0px))" }}>
        <div style={{ flex: 1, minHeight: 0, border: "1px solid var(--ink)", padding: 4, display: "flex" }}>
          <div style={{ flex: 1, minWidth: 0, border: "1px solid var(--ink)", padding: "26px 22px 22px", display: "flex", flexDirection: "column", gap: 14, overflowY: "auto" }}>
            <div className="caps red" style={{ textAlign: "center", minHeight: 18 }}>{day?.date}</div>
            {room > 600 && <Plate name={plate} frame={false} width={room <= 720 ? "auto" : 150} height={room <= 720 ? 104 : 150} style={{ alignSelf: "center", marginTop: 6, ...(room <= 720 ? { aspectRatio: "3 / 4" } : null) }} />}
            <h1 className="h1" style={{ textAlign: "center", fontSize: room <= 720 ? 27 : 34 }}>{name.charAt(0).toUpperCase() + name.slice(1)} is prayed</h1>
            {summary && <p className="rub" style={{ textAlign: "center", fontSize: 19 }}>{summary}</p>}
            <div style={{ width: 150, alignSelf: "center" }}><Divider /></div>
            <div>
              {day && (
                <>
                  <div className="row"><span style={{ fontSize: 21 }}>Days in a row</span><span className="lead" aria-hidden="true" /><span className="sc red" style={{ fontSize: 22, fontWeight: 600 }}>{day.streak}</span></div>
                  <div className="row"><span style={{ fontSize: 21 }}>Prayed today</span><span className="lead" aria-hidden="true" /><span className="sc" style={{ fontSize: 20 }}>{day.done} of 4</span></div>
                </>
              )}
              {together && (
                <div className="row"><span style={{ fontSize: 21 }}>Offered together</span><span className="lead" aria-hidden="true" /><span className="sc" style={{ fontSize: 20 }}>{together.toLocaleString("en-US")} prayers</span></div>
              )}
            </div>
            <span style={{ flex: 1 }} />
            <Link ref={doneRef} className="btn" href={doneHref} style={{ flexShrink: 0 }}>Return to Today</Link>
            {after}
          </div>
        </div>
      </div>
    </section>
  );
}
