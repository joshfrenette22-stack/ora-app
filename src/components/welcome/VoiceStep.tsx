"use client";

import { useEffect, useRef, useState } from "react";
import { useVoice } from "@/components/VoiceProvider";
import { Ic } from "@/components/Missal";
import { DEFAULT_VOICE, VOICES, VOICE_TIERS, type Voice } from "@/lib/voices";
import { PREVIEW_TEXT } from "@/lib/narration";
import { Framed } from "./parts";
import { Head, STEPS } from "./Pages";

// The voice that reads unless another is picked, then the everyday voices. The rest are a tap away in Settings.
const OFFERED = [...VOICES.filter((v) => v.id === DEFAULT_VOICE), ...VOICES.filter((v) => v.tier === VOICE_TIERS[0] && v.id !== DEFAULT_VOICE)];

/** Welcome 4: the voice that reads. Kept where Settings keeps it (VoiceProvider), so the
 *  choice is already made when the first prayer is read aloud. */
export function WelcomeVoice({ onNext }: { onNext: () => void }) {
  const { voice, setVoice } = useVoice();
  const [hearing, setHearing] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    audio.current = typeof Audio !== "undefined" ? new Audio() : null;
    return () => { audio.current?.pause(); };
  }, []);

  function hear(v: Voice) {
    const a = audio.current;
    if (!a) return;
    a.pause();
    if (hearing === v.id) { setHearing(null); return; }
    a.src = `/api/tts?text=${encodeURIComponent(PREVIEW_TEXT)}&voice=${encodeURIComponent(v.id)}`;
    a.onended = () => setHearing(null);
    a.onerror = () => setHearing(null);
    a.play().then(() => setHearing(v.id)).catch(() => setHearing(null));
  }

  return (
    <Framed label={`Before you begin, step 4 of ${STEPS}`} sized foot={<button className="btn" onClick={() => { audio.current?.pause(); onNext(); }}>Continue</button>}>
      <Head step={4} />
      <h1 className="h1" style={{ textAlign: "center", marginTop: 8 }}>Whose voice should read to you?</h1>
      <div role="radiogroup" aria-label="The voice that reads" style={{ borderBottom: "1px solid var(--edge)" }}>
        {OFFERED.map((v) => {
          const on = voice === v.id;
          const playing = hearing === v.id;
          return (
            <div key={v.id} style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 56, borderTop: "1px solid var(--edge)" }}>
              <button type="button" role="radio" aria-checked={on} onClick={() => setVoice(v.id)}
                style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0, minHeight: 56, border: 0, background: "none", textAlign: "left", padding: 0, font: "inherit", color: "inherit" }}>
                <span className="ck" aria-hidden="true" style={{ borderRadius: "50%" }}>
                  {on && <span style={{ width: 12, height: 12, borderRadius: "50%", background: "var(--red)" }} />}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ fontSize: 20, fontWeight: on ? 600 : 500 }}>{v.name}</span>
                  <span className="soft" style={{ display: "block", fontStyle: "italic", fontSize: 16, lineHeight: 1.1 }}>{v.desc.replace(" & ", " and ")}</span>
                </span>
              </button>
              <button type="button" className="ib" aria-label={playing ? `Stop ${v.name}` : `Hear ${v.name}`} aria-pressed={playing} onClick={() => hear(v)}
                style={{ color: playing ? "var(--red)" : undefined }}>
                <Ic name={playing ? "pause" : "play"} />
              </button>
            </div>
          );
        })}
      </div>
      <p className="soft" style={{ fontStyle: "italic", fontSize: 17 }}>Tap the arrow to hear a voice. You can change it, and find more voices, in Settings.</p>
    </Framed>
  );
}
