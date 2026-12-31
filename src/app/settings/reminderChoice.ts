// Which reminders are ticked and at what times, while the app is open. Nothing is
// saved (as before, when this lived inside the one page): it is held here so that
// Settings and the page for choosing a time see the same choice.

import { REMINDERS } from "@/lib/reminders";

export interface ReminderChoice { on: Record<string, boolean>; times: Record<string, string> }

const USUAL: ReminderChoice = { on: {}, times: Object.fromEntries(REMINDERS.map((r) => [r.key, r.time])) };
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
