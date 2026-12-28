"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Illustration } from "./Illustration";
import { LucideIcon } from "./UI";
import { Segmented } from "./Segmented";
import { SpokenText, useNarration, useRegisterNarration } from "./PrayerPlayer";
import { countWords } from "@/lib/words";
import type { BeadStep } from "@/lib/beads";
import { ILLUSTRATIONS, type IllustrationKey } from "@/lib/illustrations";
import { markPrayed, type JourneyKey } from "@/lib/journey";

const META: React.CSSProperties = { fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 15, color: "var(--ink-500)", lineHeight: 1.4 };
const BODY: React.CSSProperties = { fontFamily: "var(--font-body)", fontSize: 17, lineHeight: 1.55, color: "var(--ink-700)", margin: 0 };
const MAIN: React.CSSProperties = {
  width: "100%", minHeight: 56, borderRadius: 16, border: "none", cursor: "pointer",
  background: "var(--ink)", color: "var(--bone)", fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 17,
};
const QUIET: React.CSSProperties = {
  ...MAIN, background: "var(--bone-raised)", color: "var(--ink)", border: "1px solid var(--stone-300)",
};
const ALOUD_KEY = "ora-read-aloud";

/** Fades only the two ruled lines at the sides of the Rosary picture. */
const NO_RULES = "linear-gradient(to right, transparent 12%, #000 17%, #000 83%, transparent 88%)";

/** The prayer's picture. One with its own soft edge has blank sides, which are cut off. */
function Art({ name }: { name: IllustrationKey }) {
  const blankSides = !!ILLUSTRATIONS[name].feather;
  return (
    <div style={{ display: "flex", justifyContent: "center", overflow: "hidden", zoom: "calc(1 / var(--text-zoom, 1))" /* only words grow */ }}>
      <Illustration
        name={name} alt="" size={blankSides ? 600 : 300} opacity={0.9}
        feather={name === "section-rosary" ? NO_RULES : true}
        style={{ flexShrink: 0, maxWidth: "none" }}
      />
    </div>
  );
}

/**
 * A prayer on beads, one screen at a time, in silence or read aloud. The place is
 * kept on the phone under `storageKey` until the prayer is finished or begun again.
 * To show another prayer, give the component another `key` along with its steps.
 */
export function BeadPrayer({ steps, storageKey, name, about, art, journey = "devotion", options, onBegin, picture, after, doneHref = "/devotions" }: {
  steps: BeadStep[];
  storageKey: string;
  name: string;
  about: string;
  art: IllustrationKey;
  journey?: JourneyKey;
  /** Choices shown before the prayer begins, such as which mysteries. */
  options?: ReactNode;
  onBegin?: () => void;
  /** A picture for a step, above its words. */
  picture?: (index: number) => ReactNode;
  /** Shown at the end, above Done. */
  after?: ReactNode;
  doneHref?: string;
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
  useRegisterNarration(narration, name, false, art);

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

  if (view === "start") {
    return (
      <div style={{ maxWidth: 520, margin: "0 auto", padding: "24px 18px 64px", display: "grid", gap: 20 }}>
        {at > 0 ? (
          <div style={{ display: "grid", gap: 14, background: "var(--bone-raised)", border: "1px solid var(--stone-200)", borderRadius: 18, padding: 18 }}>
            <div>
              <div style={META}>You stopped at {step.title}</div>
              <div style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 24, lineHeight: 1.25, color: "var(--ink)", marginTop: 2 }}>{step.heading ?? step.part}</div>
              {step.heading && <div style={{ ...META, fontWeight: 500, marginTop: 2 }}>{step.part}</div>}
            </div>
            <button type="button" style={MAIN} onClick={() => begin(false)}>Carry on</button>
          </div>
        ) : (
          <Art name={art} />
        )}
        <p style={{ ...BODY, textAlign: "center" }}>{about}</p>
        {options}
        <Segmented label="How you’d like to pray" value={aloud} onChange={chooseAloud} options={[[false, "In silence"], [true, "Read to me"]]} />
        <button type="button" style={at > 0 ? QUIET : MAIN} onClick={() => begin(true)}>{at > 0 ? "Start from the beginning" : "Begin"}</button>
      </div>
    );
  }

  if (view === "done") {
    return (
      <div style={{ maxWidth: 520, margin: "0 auto", padding: "40px 18px 64px", display: "grid", gap: 18, textAlign: "center" }}>
        <Art name={art} />
        <h2 style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 30, color: "var(--ink)", margin: 0 }}>You’ve prayed {name}</h2>
        <p style={BODY}>Go in peace.</p>
        {after}
        <Link href={doneHref} style={{ ...MAIN, display: "grid", placeItems: "center", textDecoration: "none" }}>Done</Link>
      </div>
    );
  }

  // Over the whole screen, so nothing but the prayer is there.
  return createPortal(
    <PrayScreen
      steps={steps} at={at} aloud={aloud} playing={narration.status === "playing"} loading={narration.loading}
      wordIndex={speaking ? narration.wordIndex : -1} speaking={speaking} picture={picture?.(at)} name={name}
      onLeave={leave} onNext={next} onGo={narration.seek} onToggle={() => (speaking ? narration.toggle() : narration.play(at))}
    />,
    document.body,
  );
}

function PrayScreen({ steps, at, aloud, playing, loading, speaking, wordIndex, picture, name, onLeave, onNext, onGo, onToggle }: {
  steps: BeadStep[];
  at: number;
  aloud: boolean;
  playing: boolean;
  loading: boolean;
  speaking: boolean;
  wordIndex: number;
  picture?: ReactNode;
  name: string;
  onLeave: () => void;
  onNext: () => void;
  onGo: (i: number) => void;
  onToggle: () => void;
}) {
  const step = steps[at];
  const first = steps.findIndex((s) => s.group === step.group);
  const row = steps.filter((s) => s.group === step.group);
  // The first step of each part, for the "go to" list.
  const parts = useMemo(() => steps.map((s, i) => ({ s, i })).filter(({ s, i }) => steps[i - 1]?.group !== s.group), [steps]);

  const nextRef = useRef<HTMLButtonElement>(null);
  const wordsRef = useRef<HTMLDivElement>(null);
  useEffect(() => { nextRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { wordsRef.current?.scrollTo(0, 0); }, [at]);

  // Where each line starts in the words read aloud.
  const offsets = step.lines.map((_, i) => step.lines.slice(0, i).reduce((n, l) => n + countWords(l.text), step.speechOffset));

  return (
    <section className="pw-pray" aria-label={name} onKeyDown={(e) => { if (e.key === "Escape") onLeave(); }}>
      <div className="pw-pray-in">
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <button type="button" className="pw-iconbtn" onClick={onLeave} aria-label="Leave and keep my place"
            style={{ width: 48, height: 48, borderRadius: "50%", border: "1px solid var(--stone-200)", background: "var(--bone-raised)", color: "var(--ink)", display: "grid", placeItems: "center", cursor: "pointer", flexShrink: 0 }}>
            <LucideIcon name="x" size={20} />
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            {step.heading && <div style={META}>{step.part}</div>}
            <div style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 22, lineHeight: 1.2, color: "var(--ink)" }}>{step.heading ?? step.part}</div>
          </div>
          {/* A round button that opens the phone's own list of the parts. */}
          <div style={{ position: "relative", width: 48, height: 48, flexShrink: 0, borderRadius: "50%", border: "1px solid var(--stone-200)", background: "var(--bone-raised)", color: "var(--ink)", display: "grid", placeItems: "center" }}>
            <LucideIcon name="list" size={20} />
            <select aria-label="Go to another part" value={first} onChange={(e) => onGo(Number(e.target.value))}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%", opacity: 0, cursor: "pointer", fontSize: 16 }}>
              {parts.map(({ s, i }) => <option key={i} value={i}>{s.heading && s.heading !== s.title ? s.heading : s.part}</option>)}
            </select>
          </div>
        </div>

        <div ref={wordsRef} aria-live={aloud ? "off" : "polite"} className="pw-pray-words">
          {picture}
          {step.note && <p style={{ ...BODY, fontSize: 16, color: "var(--ink-500)" }}>{step.note}</p>}
          {step.title !== step.heading && <div style={{ ...META, fontSize: 16, color: "var(--gold-deep)" }}>{step.title}</div>}
          {step.lines.map((l, i) => (
            <div key={i} style={{ display: "flex", gap: 10, fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 24, lineHeight: 1.42, color: "var(--ink)" }}>
              {l.a && <span style={{ color: "var(--gold-deep)", flexShrink: 0 }}>{l.a}</span>}
              <SpokenText text={l.text} active={speaking} wordIndex={wordIndex} wordOffset={offsets[i]} style={{ margin: 0, font: "inherit", color: "inherit" }} />
            </div>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center" }}>
          {row.length > 1 && row.map((s, i) => {
            const here = first + i === at, past = first + i < at;
            const size = s.large ? 20 : 14;
            return (
              <button key={i} type="button" onClick={() => onGo(first + i)} aria-label={s.title} aria-current={here ? "step" : undefined}
                style={{ flex: 1, minWidth: 0, height: 44, padding: 0, border: "none", background: "transparent", cursor: "pointer", display: "grid", placeItems: "center" }}>
                <span style={{ width: size, height: size, borderRadius: "50%", border: "2px solid var(--gold-deep)", background: past ? "var(--gold-deep)" : here ? "var(--gold-faint)" : "transparent", boxShadow: here ? "0 0 0 4px var(--gold-faint)" : "none", opacity: past || here ? 1 : 0.55 }} />
              </button>
            );
          })}
        </div>

        {aloud && (
          <button type="button" style={{ ...QUIET, display: "flex", alignItems: "center", justifyContent: "center", gap: 10 }} onClick={onToggle} aria-busy={loading}>
            <LucideIcon name={playing ? "pause" : "play"} size={18} />
            {playing ? (loading ? "One moment" : "Pause") : "Read to me"}
          </button>
        )}
        <div style={{ display: "flex", gap: 10 }}>
          <button type="button" aria-label="Go back one prayer" disabled={at === 0} onClick={() => onGo(at - 1)}
            style={{ ...QUIET, width: 72, minHeight: 72, flexShrink: 0, display: "grid", placeItems: "center", opacity: at === 0 ? 0.4 : 1, cursor: at === 0 ? "default" : "pointer" }}>
            <LucideIcon name="arrow-left" size={22} />
          </button>
          <button ref={nextRef} type="button" style={{ ...MAIN, minHeight: 72, fontSize: 19 }} onClick={onNext}>{at + 1 < steps.length ? "Next" : "Amen"}</button>
        </div>
      </div>
    </section>
  );
}
