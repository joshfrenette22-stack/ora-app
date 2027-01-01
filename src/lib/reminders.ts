// Prayer reminders, as a file the phone's own calendar adds. The calendar does the
// reminding, so they ring with Prayer Warrior closed and no signal.

export interface Reminder {
  key: string;
  title: string;
  /** The usual time for it, which anyone can change. */
  time: string;
  /** The page it opens. */
  path: string;
}

export const REMINDERS: Reminder[] = [
  { key: "morning", title: "Morning Prayer", time: "07:00", path: "/hours?hour=morning" },
  { key: "angelus", title: "The Angelus", time: "12:00", path: "/devotions#angelus" },
  { key: "mercy", title: "Divine Mercy Chaplet", time: "15:00", path: "/divine-mercy" },
  { key: "rosary", title: "The Rosary", time: "19:00", path: "/rosary" },
  { key: "night", title: "Night Prayer", time: "21:00", path: "/hours?hour=night" },
];

/** The query key for fast days, days without meat and holy days. */
export const CHURCH_DAYS = "days";

/** In the same order as Date.getUTCDay(). */
export const WEEKDAYS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;
export type Weekday = typeof WEEKDAYS[number];
export type ReminderWeekdays = Partial<Record<string, readonly Weekday[]>>;

export interface ReminderDay { date: string; name: string; rules: string[] }

/** What a day asks, in a few words, or null when it asks nothing to be reminded of. */
export function dayAsks({ rules }: Pick<ReminderDay, "rules">): string | null {
  if (rules.some((r) => r.startsWith("Fast,"))) return "fast, and no meat";
  if (rules.some((r) => r.startsWith("No meat"))) return "no meat";
  if (rules.some((r) => r.startsWith("Holy day"))) return "a holy day, with Mass";
  return null;
}

const compact = (iso: string) => iso.replaceAll("-", "");
const escape = (text: string) => text.replace(/([\\;,])/g, "\\$1").replaceAll("\n", "\\n");
const nextDay = (iso: string) => new Date(Date.parse(`${iso}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

/** Calendar files keep each line under 75 bytes; the rest carries over after a space. */
function fold(line: string): string {
  const out: string[] = [];
  let part = "";
  for (const char of line) {
    if (new TextEncoder().encode(part + char).length > 73) { out.push(part); part = ""; }
    part += char;
  }
  return [...out, part].join("\r\n ");
}

interface Options {
  /** Chosen prayers: key to "HH:MM". */
  times: Record<string, string>;
  /** No selection for a prayer means every day. */
  weekdays?: ReminderWeekdays;
  days: ReminderDay[];
  /** The day they start. */
  from: string;
  /** Where Prayer Warrior is, for the links. */
  site: string;
}

export function calendarFile({ times, weekdays = {}, days, from, site }: Options): string {
  const stamp = `${compact(from)}T000000Z`;
  const alarm = (trigger: string, text: string) => ["BEGIN:VALARM", "ACTION:DISPLAY", `TRIGGER:${trigger}`, `DESCRIPTION:${escape(text)}`, "END:VALARM"];
  const event = (uid: string, title: string, link: string, lines: string[]) => [
    "BEGIN:VEVENT", `UID:${uid}@prayer-warrior`, `DTSTAMP:${stamp}`, `SUMMARY:${escape(title)}`,
    `URL:${link}`, `DESCRIPTION:${escape(`Open it in Prayer Warrior: ${link}`)}`, "TRANSP:TRANSPARENT", ...lines, "END:VEVENT",
  ];

  // No time zone on the times: noon is noon wherever the phone is.
  const prayers = REMINDERS.filter((r) => times[r.key]).flatMap((r) => {
    const chosen = weekdays[r.key];
    const start = new Date(from);
    let rule = "FREQ=DAILY";
    if (chosen?.length) {
      // DTSTART is an occurrence too, so it must fall on a chosen day.
      const offset = Math.min(...chosen.map((day) => (WEEKDAYS.indexOf(day) - start.getUTCDay() + 7) % 7));
      start.setUTCDate(start.getUTCDate() + offset);
      rule = `FREQ=WEEKLY;BYDAY=${chosen.join(",")}`;
    }
    return event(r.key, r.title, site + r.path, [
      `DTSTART:${compact(start.toISOString().slice(0, 10))}T${times[r.key].replace(":", "")}00`,
      "DURATION:PT10M", `RRULE:${rule}`, ...alarm("PT0M", r.title),
    ]);
  });
  const church = days.flatMap((day) => {
    const asks = dayAsks(day);
    if (!asks) return [];
    const title = `${day.name}: ${asks}`;
    // All day, with word of it at six the evening before.
    return event(day.date, title, `${site}/saints?date=${day.date}`, [
      `DTSTART;VALUE=DATE:${compact(day.date)}`, `DTEND;VALUE=DATE:${compact(nextDay(day.date))}`, ...alarm("-PT6H", title),
    ]);
  });

  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Prayer Warrior//Reminders//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", ...prayers, ...church, "END:VCALENDAR"]
    .map(fold).join("\r\n") + "\r\n";
}
