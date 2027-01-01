import type { NextRequest } from "next/server";
import { churchDay } from "@/lib/calendar";
import { parseDate } from "@/lib/liturgical";
import { calendarFile, CHURCH_DAYS, REMINDERS, WEEKDAYS, type ReminderDay, type ReminderWeekdays } from "@/lib/reminders";

export const dynamic = "force-dynamic";

const DAY = 86_400_000;

/**
 *   ?from=2027-01-04&angelus=12:00&rosary=19:30&rosaryDays=MO,WE,FR&days=1
 * Each prayer defaults to daily. The separate "days" flag still adds a year of
 * fast days, days without meat and holy days.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const from = parseDate(params.get("from"));
  const times: Record<string, string> = {};
  const weekdays: ReminderWeekdays = {};
  for (const { key } of REMINDERS) {
    const time = params.get(key);
    if (!time || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) continue;
    times[key] = time;
    const selection = params.get(`${key}Days`);
    if (!selection) continue;
    const requested = new Set(selection.split(","));
    const valid = WEEKDAYS.filter((day) => requested.has(day));
    if (valid.length !== requested.size) return Response.json({ error: "Choose valid days" }, { status: 400 });
    weekdays[key] = valid;
  }
  const days: ReminderDay[] = params.has(CHURCH_DAYS) && Math.abs(+from - Date.now()) < 2 * DAY
    ? await Promise.all(Array.from({ length: 366 }, (_, i) => churchDay(new Date(+from + i * DAY))))
    : [];
  if (!Object.keys(times).length && !days.length) return Response.json({ error: "Nothing to remind of" }, { status: 400 });

  const file = calendarFile({ times, weekdays, days, from: from.toISOString().slice(0, 10), site: request.nextUrl.origin });
  return new Response(file, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="prayer-reminders.ics"', "Cache-Control": "no-store" },
  });
}
