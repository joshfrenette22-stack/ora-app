import { type NextRequest } from "next/server";
import { parseDate } from "@/lib/liturgical";
import { monthDays, upcomingDays } from "@/lib/calendar";

export const dynamic = "force-dynamic";

/**
 *   ?year=2027&month=3          every day of the month
 *   ?upcoming=2027-03-01        the next few feasts and fast days after a day
 */
export async function GET(request: NextRequest) {
  const now = new Date();
  const params = request.nextUrl.searchParams;
  const near = (year: number) => Math.abs(year - now.getUTCFullYear()) <= 50;

  const from = params.get("upcoming");
  if (from) {
    const date = parseDate(from);
    return near(date.getUTCFullYear())
      ? Response.json({ upcoming: await upcomingDays(date, 6) })
      : Response.json({ error: "out of range" }, { status: 400 });
  }

  const year = Number(params.get("year")) || now.getUTCFullYear();
  const month = Number(params.get("month")) || now.getUTCMonth() + 1;
  // Each year is worked out in full and kept, so only years a person would open.
  if (!Number.isInteger(year) || !Number.isInteger(month) || !near(year) || month < 1 || month > 12) {
    return Response.json({ error: "out of range" }, { status: 400 });
  }
  return Response.json({ year, month, days: await monthDays(year, month) });
}
