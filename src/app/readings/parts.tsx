"use client";

import type { ReactNode } from "react";
import { Ic } from "@/components/Missal";
import type { Narration } from "@/components/PrayerPlayer";
import { TextSizeButtons } from "@/components/TextSizeButtons";
import { useVoice } from "@/components/VoiceProvider";
import { SPEEDS } from "@/lib/narration";

/* Parts the Readings and Hours pages share (design/boards/Readings.html, Hours.html). */

/** Listen, the reading speed, and smaller and larger text, on one line. */
export function ListenRow({ narration, tour }: { narration: Narration; tour?: string }) {
  const { speed, setSpeed } = useVoice();
  const speedLabel = `${speed}×`;
  const active = narration.status !== "idle";
  const playing = narration.status === "playing";
  const loading = narration.loading;
  return (
    <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 10 }}>
      {narration.supported && (
        <>
          <button
            type="button" className="btn btn2" data-tour={tour} aria-busy={loading}
            // Never disabled: pressing it while the sound is fetched cancels the wait.
            // play() with no argument picks up at the place kept from the last visit.
            onClick={() => (active ? narration.toggle() : narration.play())}
            style={{ minHeight: 44, fontSize: 14, cursor: loading ? "wait" : "pointer" }}
          >
            <Ic name={playing && !loading ? "pause" : "play"} size={16} />
            {loading ? "Loading…" : active ? (playing ? "Pause" : "Resume") : "Listen"}
          </button>
          {active && <button type="button" className="ib" aria-label="Stop" onClick={narration.stop}><Ic name="stop" size={20} /></button>}
          <button
            type="button" className="tab sc" aria-label={`Reading speed ${speedLabel}`}
            onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1)}
            style={{ fontSize: 17, minWidth: 44, justifyContent: "center", fontVariantNumeric: "tabular-nums" }}
          >
            {speedLabel}
          </button>
        </>
      )}
      <span style={{ flex: 1 }} />
      <TextSizeButtons />
      {/* While it plays, the player says it. */}
      {!active && narration.notice && (
        <div role="status" style={{ flexBasis: "100%", border: "1px solid var(--ink)", padding: "10px 12px", lineHeight: 1.25 }}>{narration.notice}</div>
      )}
    </div>
  );
}

/** Shown until the day's own text arrives. It never carries a text, so nobody starts
 *  on a passage that isn't the day's. */
export function Opening() {
  return (
    <div role="status" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <span className="rub" style={{ fontSize: 16.5 }}>Opening the page…</span>
      <div className="ldr" style={{ width: "70%", height: 30 }} />
      <div className="ldr" style={{ width: "100%" }} />
      <div className="ldr" style={{ width: "92%" }} />
      <div className="ldr" style={{ width: "60%" }} />
    </div>
  );
}

/** The text didn't come: say so, and offer to ask again. */
export function LoadFailed({ children, onRetry }: { children: ReactNode; onRetry: () => void }) {
  return (
    <section role="alert" style={{ display: "flex", flexDirection: "column", gap: 10, textAlign: "center", padding: "14px 0" }}>
      <p>{children}</p>
      <button type="button" className="btn btn2" style={{ alignSelf: "center" }} onClick={onRetry}>Try again</button>
    </section>
  );
}

/** ℣. and ℟. in red, before what is said and what is answered. */
export function Mark({ r = false }: { r?: boolean }) {
  return <span className="red" aria-hidden="true" style={{ fontWeight: 600, fontStyle: "normal" }}>{r ? "℟." : "℣."}</span>;
}
