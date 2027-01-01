"use client";

import { Suspense, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { REMINDERS, WEEKDAYS, type Weekday } from "@/lib/reminders";
import { SettingsBody } from "../SettingsBody";
import { clockTime, onReminderChoice, reminderChoice, setReminderChoice, usualReminders } from "../reminderChoice";

const MINUTES = [0, 15, 30, 45];
const two = (n: number) => String(n).padStart(2, "0");

/** "The Rosary" in the middle of a sentence: "the Rosary". */
const inSentence = (title: string) => (title === "Divine Mercy Chaplet" ? "the Divine Mercy Chaplet" : title.replace(/^The /, "the "));

/** One column of the time: the value before, the chosen one, the value after. */
function Wheel({ name, values, at, show, onPick }: { name: string; values: number[]; at: number; show: (v: number) => string; onPick: (i: number) => void }) {
  const before = (at + values.length - 1) % values.length;
  const after = (at + 1) % values.length;
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center" }}
      onKeyDown={(e) => { if (e.key === "ArrowUp") { e.preventDefault(); onPick(before); } if (e.key === "ArrowDown") { e.preventDefault(); onPick(after); } }}>
      <button type="button" className="sc set-wheel" aria-label={`${name} ${show(values[before])}`} onClick={() => onPick(before)}>{show(values[before])}</button>
      <span className="sc set-wheel set-wheel-now" aria-live="polite"><span className="sr-only">{name} </span>{show(values[at])}</span>
      <button type="button" className="sc set-wheel" aria-label={`${name} ${show(values[after])}`} onClick={() => onPick(after)}>{show(values[after])}</button>
    </div>
  );
}

const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/** Choosing the time of one reminder (design/boards/ReminderTime.html): a sheet over Settings. */
export default function ReminderTimePage() {
  // Which reminder is read from the address in the browser, so the page itself is
  // made once and kept like the others.
  return <Suspense><ReminderTime /></Suspense>;
}

function ReminderTime() {
  const asked = useSearchParams().get("for");
  const reminder = REMINDERS.find((r) => r.key === asked) ?? REMINDERS[0];
  const router = useRouter();
  const choice = useSyncExternalStore(onReminderChoice, reminderChoice, usualReminders);
  const [h24, m] = choice.times[reminder.key].split(":").map(Number);
  // The nearest quarter at or before the saved minute.
  const [time, setTime] = useState({ hour: h24 % 12 || 12, minute: Math.floor(m / 15), pm: h24 >= 12 });
  const [days, setDays] = useState<readonly Weekday[]>(choice.days[reminder.key] ?? WEEKDAYS);
  const sheet = useRef<HTMLDivElement>(null);

  const leave = () => router.push("/settings");
  useEffect(() => {
    sheet.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") router.push("/settings"); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);

  const chosen = `${two((time.hour % 12) + (time.pm ? 12 : 0))}:${two(MINUTES[time.minute])}`;
  function set() {
    // Choosing a time for a reminder is asking for it.
    setReminderChoice({
      on: { ...choice.on, [reminder.key]: true },
      times: { ...choice.times, [reminder.key]: chosen },
      days: { ...choice.days, [reminder.key]: WEEKDAYS.filter((day) => days.includes(day)) },
    });
    leave();
  }

  return (
    <>
      {/* The fade is on an inner part: the frame's entrance animation owns the outer one's opacity. */}
      <div aria-hidden="true" inert><div style={{ opacity: 0.28 }}><SettingsBody /></div></div>
      <div ref={sheet} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`Time for ${inSentence(reminder.title)}`} className="set-sheet" style={{ outline: "none" }}>
        <div className="caps red" style={{ textAlign: "center" }}>Remind me of {inSentence(reminder.title)} at</div>
        <div role="group" aria-label="Time" style={{ display: "flex", gap: 6 }}>
          <Wheel name="Hour" values={HOURS} at={time.hour - 1} show={String} onPick={(i) => setTime({ ...time, hour: HOURS[i] })} />
          <Wheel name="Minute" values={MINUTES} at={time.minute} show={two} onPick={(i) => setTime({ ...time, minute: i })} />
          <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center" }}>
            <span className="set-wheel" aria-hidden="true" />
            <button type="button" className="sc set-wheel set-wheel-now" aria-label={time.pm ? "pm. Change to am" : "am. Change to pm"} onClick={() => setTime({ ...time, pm: !time.pm })}>
              {time.pm ? "pm" : "am"}
            </button>
            <span className="set-wheel" aria-hidden="true" />
          </div>
        </div>
        <div role="group" aria-label="Days" style={{ display: "flex", justifyContent: "space-between", gap: 3 }}>
          {WEEKDAYS.map((day, i) => {
            const picked = days.includes(day);
            return (
              <button key={day} type="button" className="sc set-day" aria-label={DAY_NAMES[i]} aria-pressed={picked}
                style={picked ? { background: "var(--ink)", color: "var(--paper)" } : undefined}
                onClick={() => setDays(picked ? days.filter((d) => d !== day) : [...days, day])}>
                {DAY_NAMES[i].slice(0, 2)}
              </button>
            );
          })}
        </div>
        {/* At the larger text sizes the two no longer fit side by side: they stack, and no word breaks. */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button type="button" className="btn btn2" style={{ flex: "1 1 auto", whiteSpace: "nowrap" }} onClick={leave}>Cancel</button>
          <button type="button" className="btn" style={{ flex: "1.4 1 auto", whiteSpace: "nowrap" }} disabled={!days.length} onClick={set}>
            {days.length ? `Set ${clockTime(chosen)}` : "Choose a day"}
          </button>
        </div>
      </div>
    </>
  );
}
