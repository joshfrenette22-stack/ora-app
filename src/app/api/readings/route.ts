import { type NextRequest } from "next/server";
import { parseDate } from "@/lib/liturgical";
import { churchDay } from "@/lib/calendar";
import { getDailyReadings } from "@/lib/dailyReadings";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const date = parseDate(request.nextUrl.searchParams.get("date"));
  const [readings, lit] = await Promise.all([getDailyReadings(date, request.nextUrl.searchParams.get("mass")), churchDay(date)]);
  return Response.json({ ...readings, liturgical: { name: lit.name, rank: lit.rank, season: lit.season, label: lit.label, color: lit.color } });
}
