"use client";
import { useEffect, useState } from "react";
import { Divider, Pattee, Plate } from "@/components/Missal";
import { TEXT_SIZES, useTheme, type TextSize } from "@/components/ThemeProvider";
import { localDateISO } from "@/lib/clientDate";
import { REMINDERS } from "@/lib/reminders";
import { fetchToday } from "@/lib/todayData";
import { getCachedName, setUserName } from "@/lib/user";
import { Dots, Framed } from "./parts";

/* The title page and the pages shown once to a new person
   (design/boards: Main, Welcome1, Welcome2, Welcome3, TourStart). */

/** The title page of the book. */
export function TitlePage({ onOpen }: { onOpen: () => void }) {
  // Worked out in the browser, so the day is the person's own. The season comes when known.
  const [day] = useState(() => new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }));
  const [season, setSeason] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetchToday().then((d) => { if (alive) setSeason(d.liturgical.label); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  return (
    <Framed label="Prayer Warrior" gap={0} center foot={
      <div>
        <button className="btn" style={{ width: "100%" }} onClick={onOpen}>Open the app</button>
        <p className="soft" style={{ fontSize: 15, marginTop: 12, textAlign: "center", minHeight: 21 }}>{season ? `${day} · ${season}` : day}</p>
      </div>
    }>
      <div className="caps red" style={{ marginTop: 4 }}>A prayer app</div>
      <Plate name="crucifix" frame={false} width={190} height={230} style={{ marginTop: 22 }} />
      <h1 className="pw-title-name">Prayer<br />Warrior</h1>
      <div style={{ width: 150, margin: "20px 0 16px" }}><Divider /></div>
      <p style={{ maxWidth: 250, fontStyle: "italic" }}>The old school app for Catholic prayers and devotions.</p>
    </Framed>
  );
}

/** How many steps the welcome has: name, size, reminders, voice. */
export const STEPS = 4;

export function Head({ step }: { step: number }) {
  return (
    <>
      <div className="caps red" style={{ textAlign: "center" }}>Before you begin</div>
      <Dots at={step} of={STEPS} size={12} gap={10} label={`Step ${step} of ${STEPS}`} />
    </>
  );
}

interface StepProps { onNext: () => void; onSkip: () => void }

/** Welcome 1: your name. Kept where Settings keeps it (lib/user). */
export function WelcomeName({ onNext, onSkip }: StepProps) {
  const [name, setName] = useState(() => getCachedName() ?? "");
  function save(e: React.FormEvent) {
    e.preventDefault();
    // The phone keeps the name even when the copy on the server fails.
    void setUserName(name.trim()).catch(() => {});
    onNext();
  }
  return (
    <form onSubmit={save} style={{ display: "contents" }}>
      <Framed label={`Before you begin, step 1 of ${STEPS}`} foot={
        <>
          <button type="submit" className="btn">Continue</button>
          <button type="button" className="pw-under" onClick={onSkip}>Skip for now</button>
        </>
      }>
        <Head step={1} />
        <h1 className="h1" style={{ textAlign: "center", marginTop: 20 }}>What shall we call you?</h1>
        <p style={{ textAlign: "center" }}>Only your first name, to greet you. You can leave it empty.</p>
        <label htmlFor="pw-welcome-name" className="pw-sr">Your first name</label>
        <input id="pw-welcome-name" className="pw-name-field" type="text" value={name} maxLength={40} autoComplete="given-name"
          onChange={(e) => setName(e.target.value)} />
      </Framed>
    </form>
  );
}

// The four sizes ThemeProvider keeps, under the names on the board, each shown at its own size.
const SIZES: { size: TextSize; name: string; shown: number }[] = [
  { size: TEXT_SIZES[0], name: "Small", shown: 17 },
  { size: TEXT_SIZES[1], name: "Regular", shown: 20 },
  { size: TEXT_SIZES[2], name: "Large", shown: 23 },
  { size: TEXT_SIZES[3], name: "Largest", shown: 27 },
];

/** Welcome 2: the size of the words, and night pages. Both are kept by ThemeProvider. */
export function WelcomeSize({ onNext, onSkip }: StepProps) {
  const { textSize, setTextSize, night, setNight } = useTheme();
  const half = (on: boolean, left: boolean): React.CSSProperties => ({
    minHeight: 48, border: 0, borderLeft: left ? undefined : "1px solid var(--ink)", fontSize: 19, fontWeight: on ? 600 : 500,
    background: on ? "var(--ink)" : "transparent", color: on ? "var(--paper)" : "var(--ink)",
  });
  return (
    <Framed label={`Before you begin, step 2 of ${STEPS}`} foot={
      <>
        <button className="btn" onClick={onNext}>Continue</button>
        <button className="pw-under" onClick={onSkip}>Skip for now</button>
      </>
    }>
      <Head step={2} />
      <h1 className="h1" style={{ textAlign: "center", marginTop: 8 }}>How large should the words be?</h1>
      <div style={{ borderBottom: "1px solid var(--edge)" }}>
        {SIZES.map(({ size, name, shown }) => (
          <button key={name} aria-pressed={textSize === size} onClick={() => setTextSize(size)}
            style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 60, width: "100%", border: 0, borderTop: "1px solid var(--edge)", background: "none", textAlign: "left", padding: "6px 0" }}>
            <span className="ck" style={{ borderRadius: "50%" }}>
              {textSize === size && <span style={{ width: 12, height: 12, borderRadius: "50%", background: "var(--red)" }} />}
            </span>
            <span style={{ flex: 1, fontSize: shown, lineHeight: 1.15 }}>Our Father, who art in heaven</span>
            <span className="sc soft" style={{ fontSize: 16 }}>{name}</span>
          </button>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center" }}>
        <span style={{ fontSize: 20, flex: 1 }}>Night pages</span>
        <div style={{ width: 120 }}>
          <div role="group" aria-label="Night pages" style={{ display: "grid", gridTemplateColumns: "repeat(2,minmax(0,1fr))", border: "1px solid var(--ink)" }}>
            <button aria-pressed={!night} className="sc" style={half(!night, true)} onClick={() => setNight(false)}>Off</button>
            <button aria-pressed={night} className="sc" style={half(night, false)} onClick={() => setNight(true)}>On</button>
          </div>
        </div>
      </div>
    </Framed>
  );
}

// The board's shorter name for one of the reminders.
const REMINDER_NAME: Record<string, string> = { mercy: "Divine Mercy" };
// The ones ticked to begin with, as on the board.
const TICKED = ["morning", "angelus", "night"];

/** "07:00" as "7:00 am". */
function clock(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

/** Welcome 3: reminders. As in Settings, the phone's own calendar does the reminding:
 *  the button is a plain link to the calendar file (/api/reminders), and nothing is kept. */
export function WelcomeReminders({ onNext }: { onNext: () => void }) {
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(TICKED.map((key) => [key, true])));
  const [today] = useState(() => localDateISO());
  const query = new URLSearchParams({ from: today });
  for (const { key, time } of REMINDERS) if (on[key]) query.set(key, time);
  const any = REMINDERS.some(({ key }) => on[key]);

  return (
    <Framed label={`Before you begin, step 3 of ${STEPS}`} sized foot={
      <>
        {/* A plain link, so the phone hands the file to its calendar. */}
        <a className="btn" href={any ? `/api/reminders?${query}` : undefined} aria-disabled={!any} role={any ? undefined : "link"}
          style={any ? undefined : { opacity: 0.5 }} onClick={() => { if (any) onNext(); }}>Add to my calendar</a>
        <button className="pw-under" onClick={onNext}>No reminders</button>
      </>
    }>
      <Head step={3} />
      <h1 className="h1" style={{ textAlign: "center", marginTop: 8 }}>When would you like to be reminded?</h1>
      <div style={{ borderBottom: "1px solid var(--edge)" }}>
        {REMINDERS.map(({ key, title, time }) => (
          <button key={key} role="checkbox" aria-checked={!!on[key]} onClick={() => setOn({ ...on, [key]: !on[key] })}
            style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 50, width: "100%", border: 0, borderTop: "1px solid var(--edge)", background: "none", textAlign: "left", padding: 0 }}>
            <span className="ck">{on[key] && <Pattee size={13} />}</span>
            <span style={{ fontSize: 20 }}>{REMINDER_NAME[key] ?? title}</span>
            <span className="lead" aria-hidden="true" style={{ transform: "none", alignSelf: "center" }} />
            <span className="sc" style={{ fontSize: 18 }}>{clock(time)}</span>
          </button>
        ))}
      </div>
      <p className="soft" style={{ fontStyle: "italic", fontSize: 17 }}>Your phone’s calendar reminds you. No account is needed.</p>
    </Framed>
  );
}

/** The offer of the tour. */
export function TourOffer({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  return (
    <Framed label="Before you begin: a short tour" gap={14} sized foot={
      <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <button className="btn" onClick={onYes}>Show me around</button>
        <button className="btn btn2" onClick={onNo}>Not now</button>
        <p className="rub" style={{ textAlign: "center", fontSize: 16.5 }}>You can take the tour later from Settings.</p>
      </div>
    }>
      <div className="caps red" style={{ textAlign: "center" }}>Before you begin</div>
      <Plate name="lectern" frame={false} width={150} height={150} alt="Engraving of an open book on a lectern before the rising sun" style={{ alignSelf: "center", marginTop: 6 }} />
      <h1 className="h1 pw-h1-32" style={{ textAlign: "center" }}>Shall I show you around the app?</h1>
      <p style={{ textAlign: "center" }}>Seven short notes, one on each part. It takes under a minute.</p>
      <div style={{ width: 150, alignSelf: "center" }}><Divider /></div>
      <div>
        <div className="row"><span style={{ fontSize: 20 }}>Today</span><span className="lead" /><span className="sc soft">2 notes</span></div>
        <div className="row"><span style={{ fontSize: 20 }}>Pray, Readings, Bible, the year</span><span className="lead" /><span className="sc soft">4 notes</span></div>
        <div className="row"><span style={{ fontSize: 20 }}>Settings</span><span className="lead" /><span className="sc soft">1 note</span></div>
      </div>
    </Framed>
  );
}
