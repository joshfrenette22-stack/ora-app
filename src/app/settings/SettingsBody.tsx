"use client";

import { startTour } from "@/components/SplashScreen";
import Link from "next/link";
import { useVoice } from "@/components/VoiceProvider";
import { TEXT_SIZES, useTheme } from "@/components/ThemeProvider";
import { NameField } from "@/components/NameField";
import { ReminderPicker } from "@/components/ReminderPicker";
import { Ic } from "@/components/Missal";
import { VOICES } from "@/lib/voices";
import "./settings.css";

export const HEAD: React.CSSProperties = { margin: 0, fontSize: 14 };
const LINE: React.CSSProperties = { display: "flex", alignItems: "center", minHeight: 56 };

/** "1×", "1.25×": a reading speed as the page prints it. */
export const speedLabel = (s: number) => `${s}×`;

/** The words under a voice's name: "Calm and clear". */
export const voiceWords = (desc: string) => desc.replace(" & ", " and ");

/** The Settings page itself (design/boards/Settings.html). Also drawn, faded and out of
 *  reach, behind the sheet for choosing a reminder's time. */
export function SettingsBody() {
  const { voice, speed } = useVoice();
  const { night, setNight, textSize, setTextSize } = useTheme();
  const at = TEXT_SIZES.indexOf(textSize);
  const chosen = VOICES.find((v) => v.id === voice) ?? VOICES[0];

  return (
    <div className="gut set-page">
      <section style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <h2 className="caps red" style={HEAD}>Your name and display</h2>
        <NameField />
      </section>

      <section style={{ borderTop: "1px solid var(--ink)", borderBottom: "1px solid var(--ink)" }}>
        <div style={LINE}>
          <span style={{ fontSize: 20, flex: 1 }}>Text size</span>
          {([[-1, "Smaller text", 16], [1, "Larger text", 26]] as const).map(([step, label, fontSize]) => {
            const size = TEXT_SIZES[at + step];
            return (
              <button key={label} type="button" className="ib" aria-label={label} disabled={!size} onClick={() => size && setTextSize(size)}
                style={{ fontSize, opacity: size ? 1 : 0.4, cursor: size ? "pointer" : "default" }}>A</button>
            );
          })}
        </div>
        <div style={{ ...LINE, borderTop: "1px solid var(--edge)" }}>
          <span style={{ fontSize: 20, flex: 1 }}>Night pages</span>
          <div style={{ width: 120 }}>
            <div role="group" aria-label="Night pages" className="set-choice" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
              <button type="button" className="sc" aria-pressed={!night} onClick={() => setNight(false)}>Off</button>
              <button type="button" className="sc" aria-pressed={night} onClick={() => setNight(true)}>On</button>
            </div>
          </div>
        </div>
        <Link href="/settings/voice#speed" style={{ ...LINE, borderTop: "1px solid var(--edge)" }}>
          <span style={{ fontSize: 20, flex: 1 }}>Reading speed</span>
          <span className="sc red" style={{ fontSize: 19, fontWeight: 600 }}>{speedLabel(speed)}</span>
        </Link>
      </section>

      <section>
        <h2 className="caps red" style={{ ...HEAD, marginBottom: 8 }}>Reminders</h2>
        <ReminderPicker />
      </section>

      <section>
        <h2 className="caps red" style={{ ...HEAD, marginBottom: 4 }}>The voice that reads</h2>
        <Link className="row" href="/settings/voice">
          <span style={{ fontSize: 20 }}>{chosen.name}</span>
          <span className="lead" aria-hidden="true" />
          <span className="soft" style={{ fontStyle: "italic", fontSize: 16.5 }}>{voiceWords(chosen.desc)}</span>
        </Link>
      </section>

      {/* The board draws no way from here to the second page of Settings; this line is it. */}
      <Link href="/settings/you" style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 48, borderTop: "1px solid var(--ink)", paddingTop: 6 }}>
        <span style={{ fontSize: 20, flex: 1 }}>Your streak, other phone and data</span>
        <Ic name="fwd" size={20} />
      </Link>
      <button type="button" onClick={() => startTour()} style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 48, width: "100%", textAlign: "left", background: "none", border: 0, borderTop: "1px solid var(--edge)", padding: 0, color: "inherit", font: "inherit", cursor: "pointer" }}>
        <span style={{ fontSize: 20, flex: 1 }}>Take the tour again</span>
        <Ic name="fwd" size={20} />
      </button>
    </div>
  );
}
