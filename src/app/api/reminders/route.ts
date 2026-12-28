import { type NextRequest } from "next/server";
import { churchDay } from "@/lib/calendar";
import { parseDate } from "@/lib/liturgical";
import { calendarFile, CHURCH_DAYS, REMINDERS, type ReminderDay } from "@/lib/reminders";

export const dynamic = "force-dynamic";

const DAY = 86_400_000;

/**
 *   ?from=2027-01-04&angelus=12:00&rosary=19:30&days=1
 * A calendar file with the reminders asked for. "days" adds a year of fast days, days
 * without meat and holy days.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const from = parseDate(params.get("from"));
  const times = Object.fromEntries(REMINDERS.flatMap(({ key }) => {
    const time = params.get(key);
    return time && /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? [[key, time]] : [];
  }));
  const days: ReminderDay[] = params.has(CHURCH_DAYS) && Math.abs(+from - Date.now()) < 2 * DAY
    ? await Promise.all(Array.from({ length: 366 }, (_, i) => churchDay(new Date(+from + i * DAY))))
    : [];
  if (!Object.keys(times).length && !days.length) return Response.json({ error: "Nothing to remind of" }, { status: 400 });

  const file = calendarFile({ times, days, from: from.toISOString().slice(0, 10), site: request.nextUrl.origin });
  return new Response(file, {
    headers: { "Content-Type": "text/calendar; charset=utf-8", "Content-Disposition": 'inline; filename="prayer-reminders.ics"', "Cache-Control": "no-store" },
  });
}
