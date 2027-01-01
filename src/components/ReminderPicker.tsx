"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Pattee } from "@/components/Missal";
import { localDateISO } from "@/lib/clientDate";
import { CHURCH_DAYS, REMINDERS, WEEKDAYS } from "@/lib/reminders";
import { clockTime, onReminderChoice, reminderChoice, setReminderChoice, usualReminders } from "@/app/settings/reminderChoice";

/** Pick prayers and times; the phone's own calendar does the reminding. */
export function ReminderPicker() {
  const choice = useSyncExternalStore(onReminderChoice, reminderChoice, usualReminders);
  const { on, times } = choice;
  const [today, setToday] = useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setToday(localDateISO()), []);

  const query = new URLSearchParams({ from: today });
  for (const { key } of REMINDERS) {
    if (!on[key] || !times[key]) continue;
    query.set(key, times[key]);
    const days = choice.days[key];
    if (days?.length && days.length < WEEKDAYS.length) query.set(`${key}Days`, days.join(","));
  }
  if (on[CHURCH_DAYS]) query.set(CHURCH_DAYS, "1");
  const any = [...query.keys()].length > 1;

  const tick = (key: string, words: string) => (
    <button type="button" role="checkbox" aria-checked={!!on[key]} className="set-pick"
      onClick={() => setReminderChoice({ ...choice, on: { ...on, [key]: !on[key] } })}>
      <span className="ck" aria-hidden="true">{on[key] && <Pattee size={13} />}</span>
      <span>{words}</span>
    </button>
  );

  return (
    <>
      {REMINDERS.map(({ key, title }) => (
        <div key={key} className="set-line">
          {tick(key, title)}
          <span className="lead" aria-hidden="true" style={{ transform: "none", alignSelf: "center" }} />
          <Link href={`/settings/reminder?for=${key}`} className="sc" aria-label={`Time for ${title}: ${clockTime(times[key])}`}
            style={{ fontSize: 18, minHeight: 44, display: "inline-flex", alignItems: "center", whiteSpace: "nowrap" }}>
            {clockTime(times[key])}
          </Link>
        </div>
      ))}
      <div className="set-line" style={{ padding: "6px 0" }}>{tick(CHURCH_DAYS, "Fast days, days without meat and holy days")}</div>
      <p className="soft" style={{ fontStyle: "italic", fontSize: 16.5, margin: "0 0 12px", paddingTop: 10, borderTop: "1px solid var(--edge)" }}>
        Your phone&rsquo;s calendar reminds you, even with the app closed.
      </p>
      {/* A plain link, so the phone hands the file to its calendar. */}
      {any
        ? <a className="btn" href={`/api/reminders?${query}`} style={{ width: "100%" }}>Add to my calendar</a>
        : <button type="button" className="btn" disabled style={{ width: "100%" }}>Choose what to be reminded of</button>}
    </>
  );
}
