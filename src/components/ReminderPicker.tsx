"use client";

import { useEffect, useState } from "react";
import { localDateISO } from "@/lib/clientDate";
import { CHURCH_DAYS, REMINDERS } from "@/lib/reminders";

const LABEL: React.CSSProperties = { display: "flex", alignItems: "center", gap: 12, flex: "1 1 190px", minHeight: 48, cursor: "pointer", fontFamily: "var(--font-body)", fontWeight: 600, fontSize: 17, color: "var(--ink)" };
const BOX: React.CSSProperties = { width: 24, height: 24, flexShrink: 0, accentColor: "var(--gold-deep)" };
const NOTE: React.CSSProperties = { margin: 0, fontFamily: "var(--font-body)", fontSize: 14, lineHeight: 1.5, color: "var(--ink-500)" };

/** Pick prayers and times; the phone's own calendar does the reminding. */
export function ReminderPicker() {
  const [on, setOn] = useState<Record<string, boolean>>({});
  const [times, setTimes] = useState(() => Object.fromEntries(REMINDERS.map((r) => [r.key, r.time])));
  const [today, setToday] = useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setToday(localDateISO()), []);

  const query = new URLSearchParams({ from: today });
  for (const { key } of REMINDERS) if (on[key] && times[key]) query.set(key, times[key]);
  if (on[CHURCH_DAYS]) query.set(CHURCH_DAYS, "1");
  const any = [...query.keys()].length > 1;
  const box = (key: string) => (
    <input type="checkbox" checked={!!on[key]} onChange={(e) => setOn({ ...on, [key]: e.target.checked })} style={BOX} />
  );

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 6, padding: "10px 16px 16px", borderRadius: 12, background: "var(--bone-raised)", border: "1px solid var(--stone-200)" }}>
      {REMINDERS.map(({ key, title }) => (
        <div key={key} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 10px", borderBottom: "1px solid var(--stone-200)", padding: "4px 0" }}>
          <label style={LABEL}>{box(key)}{title}</label>
          <input type="time" aria-label={`Time for ${title}`} value={times[key]} onChange={(e) => setTimes({ ...times, [key]: e.target.value })}
            style={{ minHeight: 44, padding: "0 10px", borderRadius: 10, border: "1px solid var(--stone-300)", background: "var(--bone)", color: "var(--ink)", fontFamily: "var(--font-body)", fontSize: 16, opacity: on[key] ? 1 : 0.6 }} />
        </div>
      ))}
      <label style={{ ...LABEL, flex: undefined, padding: "4px 0" }}>{box(CHURCH_DAYS)}Fast days, days without meat and holy days</label>
      {/* A plain link, so the phone hands the file to its calendar. */}
      <a href={any ? `/api/reminders?${query}` : undefined} aria-disabled={!any}
        style={{ display: "grid", placeItems: "center", minHeight: 52, padding: "0 18px", borderRadius: 14, textAlign: "center", textDecoration: "none", background: any ? "var(--ink)" : "var(--stone-200)", color: any ? "var(--bone)" : "var(--ink-500)", fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 16 }}>
        {any ? "Add to my calendar" : "Choose what to be reminded of"}
      </a>
      <p style={{ ...NOTE, marginTop: 4 }}>Your phone&rsquo;s calendar reminds you, even with Ora closed. To stop or move one, change it in your calendar.</p>
    </div>
  );
}
