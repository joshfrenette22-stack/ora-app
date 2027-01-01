// Settings and the time sheet share these choices while the app is open.
// Once added, the phone's calendar keeps the reminders.

import { REMINDERS, type ReminderWeekdays } from "@/lib/reminders";

export interface ReminderChoice {
  on: Record<string, boolean>;
  times: Record<string, string>;
  days: ReminderWeekdays;
}

const USUAL: ReminderChoice = { on: {}, times: Object.fromEntries(REMINDERS.map((r) => [r.key, r.time])), days: {} };
let choice = USUAL;
const listeners = new Set<() => void>();

export const reminderChoice = () => choice;
export const usualReminders = () => USUAL;

export function setReminderChoice(next: ReminderChoice) {
  choice = next;
  listeners.forEach((tell) => tell());
}

export function onReminderChoice(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** "19:30" as the page prints it: "7:30 pm". */
export function clockTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}
