"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Illustration } from "./Illustration";
import { LucideIcon } from "./UI";
import { ListenButton, SpokenText, useNarration, useRegisterNarration } from "./PrayerPlayer";
import type { BeadStep } from "@/lib/beads";
import type { IllustrationKey } from "@/lib/illustrations";
import { markPrayed } from "@/lib/journey";

const META: React.CSSProperties = { fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 15, color: "var(--ink-500)", lineHeight: 1.5 };
const BODY: React.CSSProperties = { fontFamily: "var(--font-body)", fontSize: 17, lineHeight: 1.6, color: "var(--ink-700)", margin: 0 };
const MAIN: React.CSSProperties = {
  width: "100%", minHeight: 56, borderRadius: 16, border: "none", cursor: "pointer",
  background: "var(--ink)", color: "var(--bone)", fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 17,
};
const QUIET: React.CSSProperties = {
  ...MAIN, background: "var(--bone-raised)", color: "var(--ink)", border: "1px solid var(--stone-300)",
};

/**
 * A chaplet prayed bead by bead, in silence or read aloud. The place is kept on the
 * phone (by useNarration's storageKey) until the prayer is finished or begun again.
 */
export function BeadPrayer({ steps, storageKey, name, about, art }: {
  steps: BeadStep[];
  storageKey: string;
  name: string;
  about: string;
  art: IllustrationKey;
}) {
  const [view, setView] = useState<"start" | "pray" | "done">("start");
  const [aloud, setAloud] = useState(false);

  const segments = useMemo(() => steps.map((s, i) => ({ id: String(i), label: `${s.group} · ${s.title}`, text: s.speech })), [steps]);
  const narration = useNarration({ segments, storageKey, onComplete: finish });
  useRegisterNarration(narration, name, false, art);

  const at = Math.min(narration.index, steps.length - 1);
  const step = steps[at];
  const speaking = narration.status !== "idle";

  function finish() {
    markPrayed("devotion");
    setView("done");
  }
  function begin(fromStart: boolean) {
    if (fromStart) narration.stop(); // forgets the kept place
    narration.reset(fromStart ? 0 : at); // so a paused voice doesn't start again in silence
    setView("pray");
    // Started inside the tap itself: iPhones refuse sound that begins any later.
    if (aloud) narration.play(fromStart ? 0 : at);
  }
  function leave() {
    if (speaking) narration.pause();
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
        <div style={{ textAlign: "center" }}><Illustration name={art} alt="" size={180} feather={false} opacity={0.85} style={{ margin: "0 auto" }} /></div>
        <p style={{ ...BODY, textAlign: "center" }}>{about}</p>

        <div role="group" aria-label="How you’d like to pray" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4, background: "var(--paper-edge)", borderRadius: 14, padding: 4 }}>
          {([[false, "In silence"], [true, "Read to me"]] as const).map(([value, label]) => (
            <button key={label} type="button" aria-pressed={aloud === value} onClick={() => setAloud(value)}
              style={{ minHeight: 48, border: "none", borderRadius: 11, cursor: "pointer", fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 16, background: aloud === value ? "var(--bone-raised)" : "transparent", color: "var(--ink)", boxShadow: aloud === value ? "var(--shadow-sm)" : "none" }}>
              {label}
            </button>
          ))}
        </div>

        {at > 0 ? (
          <div style={{ display: "grid", gap: 12, background: "var(--bone-raised)", border: "1px solid var(--stone-200)", borderRadius: 18, padding: 18 }}>
            <div>
              <div style={META}>You stopped at</div>
              <div style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 22, color: "var(--ink)" }}>{step.group}, {step.title}</div>
            </div>
            <button type="button" style={MAIN} onClick={() => begin(false)}>Carry on</button>
            <button type="button" style={QUIET} onClick={() => begin(true)}>Start again</button>
          </div>
        ) : (
          <button type="button" style={MAIN} onClick={() => begin(true)}>Begin</button>
        )}
      </div>
    );
  }

  if (view === "done") {
    return (
      <div style={{ maxWidth: 520, margin: "0 auto", padding: "40px 18px 64px", display: "grid", gap: 18, textAlign: "center" }}>
        <Illustration name={art} alt="" size={200} feather={false} opacity={0.85} style={{ margin: "0 auto" }} />
        <h2 style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 30, color: "var(--ink)", margin: 0 }}>You’ve prayed the {name}</h2>
        <p style={BODY}>Go in peace.</p>
        <Link href="/devotions" style={{ ...MAIN, display: "grid", placeItems: "center", textDecoration: "none" }}>Done</Link>
      </div>
    );
  }

  const first = steps.findIndex((s) => s.group === step.group);
  const row = steps.filter((s) => s.group === step.group);
  return (
    <div style={{ maxWidth: 560, minHeight: "100%", margin: "0 auto", padding: "18px 18px 20px", display: "flex", flexDirection: "column", gap: 16 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button type="button" className="pw-iconbtn" onClick={leave} aria-label="Leave and keep my place"
          style={{ width: 48, height: 48, borderRadius: "50%", border: "1px solid var(--stone-200)", background: "var(--bone-raised)", color: "var(--ink)", display: "grid", placeItems: "center", cursor: "pointer", flexShrink: 0 }}>
          <LucideIcon name="x" size={20} />
        </button>
        <div style={{ ...META, color: "var(--ink)" }}>{step.group}</div>
      </div>

      <div aria-live={aloud ? "off" : "polite"} style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", gap: 12, minHeight: 200 }}>
        <div style={{ ...META, fontSize: 16, color: "var(--gold-deep)" }}>{step.title}</div>
        <SpokenText text={step.prayer} active={speaking} wordIndex={narration.wordIndex} wordOffset={step.speechOffset}
          style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 25, lineHeight: 1.42, color: "var(--ink)", margin: 0 }} />
      </div>

      {aloud && <div style={{ display: "flex", justifyContent: "center" }}><ListenButton narration={narration} label="Read to me" /></div>}

      <div style={{ display: "flex", alignItems: "center" }}>
        {row.map((s, i) => {
          const here = first + i === at, past = first + i < at;
          const size = s.large ? 20 : 14;
          return (
            <button key={i} type="button" onClick={() => narration.seek(first + i)} aria-label={s.title} aria-current={here ? "step" : undefined}
              style={{ flex: 1, minWidth: 0, height: 48, padding: 0, border: "none", background: "transparent", cursor: "pointer", display: "grid", placeItems: "center" }}>
              <span style={{ width: size, height: size, borderRadius: "50%", border: "2px solid var(--gold-deep)", background: past ? "var(--gold-deep)" : here ? "var(--gold-faint)" : "transparent", boxShadow: here ? "0 0 0 4px var(--gold-faint)" : "none", opacity: past || here ? 1 : 0.55 }} />
            </button>
          );
        })}
      </div>

      <button type="button" style={{ ...MAIN, minHeight: 72, fontSize: 19 }} onClick={next}>{at + 1 < steps.length ? "Next" : "Amen"}</button>
    </div>
  );
}
