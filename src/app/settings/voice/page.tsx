"use client";

import { useEffect, useRef, useState } from "react";
import { useVoice } from "@/components/VoiceProvider";
import { Ic } from "@/components/Missal";
import { VOICES, VOICE_TIERS, TIER_NAME, type Voice } from "@/lib/voices";
import { PREVIEW_TEXT, SPEEDS } from "@/lib/narration";
import { HEAD, speedLabel, voiceWords } from "../SettingsBody";
import "../settings.css";
import { VoiceWave } from "@/components/player/VoiceWave";
import { MusicPicker } from "@/components/player/Music";
import { WAVE_STYLES, sampleWave, setWaveStyle, useWaveStyle, type WaveStyle } from "@/lib/waveStyle";

// A sample of each wave, moving to a stand-in shaped like speech.
const SAMPLE = sampleWave();
const sampleFrac = () => ((performance.now() / 1000) % 22 + 1) / 24;
function WaveSample({ style }: { style: WaveStyle }) {
  return <VoiceWave envelope={SAMPLE} getPlayFrac={sampleFrac} playing loading={false} height={26} style={style} />;
}

/** The voice that reads, and how fast (design/boards/Voices.html). */
export default function VoicePage() {
  const { voice, setVoice, speed, setSpeed } = useVoice();
  const wave = useWaveStyle();
  const [cloud, setCloud] = useState(true);
  const [previewing, setPreviewing] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    audioRef.current = typeof Audio !== "undefined" ? new Audio() : null;
    let alive = true;
    fetch("/api/tts?probe=1").then((r) => { if (alive) setCloud(r.status === 204); }).catch(() => {});
    return () => { alive = false; audioRef.current?.pause(); };
  }, []);

  function preview(v: Voice) {
    const a = audioRef.current;
    if (!a || !cloud) return;
    if (previewing === v.id) { a.pause(); setPreviewing(null); return; }
    a.pause();
    a.src = `/api/tts?text=${encodeURIComponent(PREVIEW_TEXT)}&voice=${encodeURIComponent(v.id)}`;
    a.onended = () => setPreviewing(null);
    a.onerror = () => setPreviewing(null);
    a.play().then(() => setPreviewing(v.id)).catch(() => setPreviewing(null));
  }

  return (
    <div className="gut set-page">
      <p>Choose the voice that reads the readings, prayers, and the Rosary aloud.</p>

      {!cloud && (
        <p role="status" className="rub" style={{ fontSize: 17 }}>
          These voices are heard once the cloud voice is turned on. Until then the app uses your
          device&rsquo;s built-in voice, and your choice here is kept for when it&rsquo;s ready.
        </p>
      )}

      {VOICE_TIERS.map((tier) => {
        const voices = VOICES.filter((v) => v.tier === tier);
        if (voices.length === 0) return null;
        return (
          <section key={tier}>
            <div className="hr"><h2 className="caps" style={{ ...HEAD, textAlign: "center" }}>{TIER_NAME[tier]}</h2></div>
            <div role="radiogroup" aria-label={TIER_NAME[tier]} style={{ marginTop: 8, borderBottom: "1px solid var(--edge)" }}>
              {voices.map((v) => {
                const on = voice === v.id;
                const playing = previewing === v.id;
                return (
                  <div key={v.id} className="set-line" style={{ minHeight: 54 }}>
                    <button type="button" role="radio" aria-checked={on} className="set-pick" onClick={() => setVoice(v.id)} style={{ flex: 1, minHeight: 54, minWidth: 0 }}>
                      <span className="ck" aria-hidden="true" style={{ borderRadius: "50%" }}>
                        {on && <span style={{ width: 12, height: 12, borderRadius: "50%", background: "var(--red)" }} />}
                      </span>
                      <span style={{ flex: 1, minWidth: 0 }}>
                        <span style={{ fontSize: 21, fontWeight: on ? 600 : 500 }}>{v.name}</span>
                        <span className="soft" style={{ display: "block", fontStyle: "italic", fontSize: 16, lineHeight: 1.1 }}>{voiceWords(v.desc)} · {v.gender}</span>
                      </span>
                    </button>
                    <button type="button" className="ib" aria-label={playing ? `Stop ${v.name}` : `Hear ${v.name}`} aria-pressed={playing} disabled={!cloud} onClick={() => preview(v)}
                      style={{ color: playing ? "var(--red)" : undefined, opacity: cloud ? 1 : 0.4, cursor: cloud ? "pointer" : "default" }}>
                      <Ic name={playing ? "pause" : "play"} />
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}

      <section style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="hr"><h2 className="caps" style={{ ...HEAD, textAlign: "center" }}>The wave</h2></div>
        <p className="rub" style={{ fontSize: 17 }}>How the voice is drawn while it reads.</p>
        <div role="radiogroup" aria-label="The wave" style={{ borderBottom: "1px solid var(--edge)" }}>
          {WAVE_STYLES.map((w) => {
            const on = w.key === wave;
            return (
              <button key={w.key} type="button" role="radio" aria-checked={on} onClick={() => setWaveStyle(w.key)}
                style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", minHeight: 64, padding: "10px 0", border: 0, borderTop: "1px solid var(--edge)", background: "none", textAlign: "left", font: "inherit", color: "var(--ink)" }}>
                <span className="ck" style={{ borderRadius: "50%" }} aria-hidden="true">{on && <span style={{ width: 12, height: 12, borderRadius: "50%", background: "var(--red)" }} />}</span>
                <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                  <span style={{ fontSize: 21, fontWeight: on ? 600 : 500, lineHeight: 1.2 }}>{w.name}</span>
                  <WaveSample style={w.key} />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section id="music" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="hr"><h2 className="caps" style={{ ...HEAD, textAlign: "center" }}>Music</h2></div>
        <p className="rub" style={{ fontSize: 17 }}>Plays softly under the voice.</p>
        <MusicPicker tryOut />
      </section>

      <section id="speed" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="hr"><h2 className="caps" style={{ ...HEAD, textAlign: "center" }}>Reading speed</h2></div>
        <div role="group" aria-label="Reading speed" className="set-choice" style={{ gridTemplateColumns: `repeat(${SPEEDS.length}, minmax(0, 1fr))` }}>
          {SPEEDS.map((s) => (
            <button key={s} type="button" className="sc" aria-pressed={speed === s} onClick={() => setSpeed(s)}>{speedLabel(s)}</button>
          ))}
        </div>
      </section>
    </div>
  );
}
