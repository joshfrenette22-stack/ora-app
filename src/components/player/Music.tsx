"use client";

// The music under the voice: what plays it, and where it is chosen (the boards "Player
// with music" and "Choosing music"). What goes with what is in lib/moods.ts.

import { useEffect, useState } from "react";
import { Ic } from "../Missal";
import { useNowPlayingLive } from "../NowPlayingProvider";
import { MOODS, type Mood } from "@/lib/moods";
import { LOUDNESS, allowMusic, music, setMusic, useMusicSetting, wakeMusic, type MusicChoice } from "@/lib/music";

/** Plays the music while something is read, rests with it, and ends after it.
 *  Rendered once, in AppShell. Shows nothing. */
export function MusicUnderVoice() {
  const { narration, mood } = useNowPlayingLive();
  const { choice, loud } = useMusicSetting();
  const status = narration?.status ?? "idle";
  const plays: Mood | null = choice === "none" ? null : choice === "matched" ? mood ?? "peaceful" : choice;

  useEffect(() => {
    music(status === "idle" || !plays ? null : { mood: plays, loud, go: status === "playing" });
  }, [status, plays, loud]);

  useEffect(() => {
    const seen = () => { if (!document.hidden) wakeMusic(); };
    document.addEventListener("visibilitychange", seen);
    return () => { document.removeEventListener("visibilitychange", seen); music(null); };
  }, []);
  return null;
}

/** The moods and how loud they are. `tryOut` adds a button to hear each, where nothing is being read. */
export function MusicPicker({ tryOut = false }: { tryOut?: boolean }) {
  const { choice, loud } = useMusicSetting();
  const [trying, setTrying] = useState<Mood | null>(null);
  useEffect(() => {
    if (!tryOut) return;
    music(trying && { mood: trying, loud, go: true });
  }, [tryOut, trying, loud]);
  useEffect(() => () => { if (tryOut) music(null); }, [tryOut]);

  function choose(next: MusicChoice) {
    setMusic({ choice: next });
    if (next !== "none") allowMusic();
  }
  const rows: { key: MusicChoice; name: string; words: string; mood?: Mood }[] = [
    { key: "matched", name: "Matched to the prayer", words: "" },
    ...MOODS.map((m) => ({ key: m.key, name: m.name, words: m.words, mood: m.key })),
    { key: "none", name: "None", words: "Only the voice" },
  ];
  return (
    <>
      <div role="radiogroup" aria-label="Which music" style={{ borderTop: "1px solid var(--ink)" }}>
        {rows.map((r) => (
          <div key={r.key} style={{ display: "flex", alignItems: "center", borderBottom: "1px solid var(--edge)" }}>
            <button type="button" role="radio" aria-checked={r.key === choice} onClick={() => choose(r.key)}
              style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0, minHeight: 50, border: 0, background: "none", padding: 0, textAlign: "left" }}>
              <span className="ck" aria-hidden="true" style={{ borderRadius: "50%" }}>
                {r.key === choice && <span style={{ width: 12, height: 12, borderRadius: "50%", background: "var(--red)" }} />}
              </span>
              {/* With large letters the words drop under the name. */}
              <span style={{ flex: 1, minWidth: 0, display: "flex", flexWrap: "wrap", alignItems: "baseline", columnGap: 10, padding: "6px 0" }}>
              <span style={{ fontSize: 20, lineHeight: 1.2, fontWeight: r.key === choice ? 600 : 500 }}>{r.name}</span>
              {r.words && <span className="lead" aria-hidden="true" style={{ flex: "1 1 14px" }} />}
              {r.words && <span className="soft" style={{ fontStyle: "italic", fontSize: 16.5, lineHeight: 1.2 }}>{r.words}</span>}
              </span>
            </button>
            {tryOut && (r.mood ? (
              <button type="button" className="ib" aria-pressed={trying === r.mood} aria-label={trying === r.mood ? `Stop ${r.name}` : `Hear ${r.name}`}
                style={{ color: trying === r.mood ? "var(--red)" : undefined }}
                onClick={() => { allowMusic(true); setTrying(trying === r.mood ? null : r.mood!); }}>
                <Ic name={trying === r.mood ? "pause" : "play"} />
              </button>
            ) : <span style={{ width: 44 }} />)}
          </div>
        ))}
      </div>
      <div>
        <h3 className="sc" style={{ margin: "0 0 6px", fontSize: 19, fontWeight: 600 }}>How loud</h3>
        <div role="group" aria-label="How loud" style={{ display: "flex", border: "1px solid var(--ink)" }}>
          {LOUDNESS.map((l) => (
            <button key={l.key} type="button" className="sc" aria-pressed={l.key === loud} onClick={() => setMusic({ loud: l.key })}
              style={{ flex: 1, minHeight: 48, border: 0, fontSize: 19, fontWeight: 600, background: l.key === loud ? "var(--ink)" : "none", color: l.key === loud ? "var(--paper)" : "var(--ink)" }}>
              {l.name}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

/** The music, chosen over the player while it reads. */
export function MusicSheet({ onClose }: { onClose: () => void }) {
  return (
    <div onClick={onClose}
      style={{ position: "absolute", inset: 0, zIndex: 10, maxWidth: "none", display: "flex", flexDirection: "column", justifyContent: "flex-end", background: "color-mix(in srgb, var(--cover) 45%, transparent)" }}>
      <div role="dialog" aria-label="Music" onClick={(e) => e.stopPropagation()}
        style={{ background: "var(--paper)", borderTop: "4px double var(--ink)", maxHeight: "86%", display: "flex", flexDirection: "column", width: "100%", maxWidth: 560, margin: "0 auto", padding: "10px 22px max(env(safe-area-inset-bottom, 0px), 18px)" }}>
        <div style={{ display: "flex", alignItems: "center", paddingBottom: 10 }}>
          <div style={{ flex: 1 }}>
            <h2 className="sc" style={{ margin: 0, fontSize: 21, fontWeight: 700, lineHeight: 1.2 }}>Music</h2>
            <p className="rub" style={{ margin: 0, fontSize: 16.5, lineHeight: 1.2 }}>Plays softly under the voice.</p>
          </div>
          <button className="ib pw-player-btn" onClick={onClose} aria-label="Close" autoFocus style={{ marginRight: -10 }}><Ic name="x" /></button>
        </div>
        <div style={{ overflowY: "auto", minHeight: 0, display: "flex", flexDirection: "column", gap: 12 }}>
          <MusicPicker />
          <p className="soft" style={{ margin: 0, fontSize: 17, lineHeight: 1.3 }}>It goes on through the pauses and fades when the reading ends. Matched picks the music by what you are praying.</p>
        </div>
      </div>
    </div>
  );
}
