import { type NextRequest } from "next/server";
import { parseDate, badgeSeason } from "@/lib/liturgical";
import { saintOfDay } from "@/lib/saintOfDay";
import { getDailyReadings } from "@/lib/dailyReadings";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const date = parseDate(request.nextUrl.searchParams.get("date"));
  const [day, readings] = await Promise.all([saintOfDay(date), getDailyReadings(date)]);

  return Response.json({
    date: day.date,
    liturgical: { season: day.season, color: day.color, label: day.label, name: day.name, rank: day.rank, badgeSeason: badgeSeason(day.color) },
    rules: day.rules,
    saint: { name: day.name, line: day.entries[0]?.line ?? day.note, rankLabel: day.rankLabel },
    readings: {
      first: { cite: readings.first.cite, title: readings.first.title },
      psalm: { cite: readings.psalm.cite, title: readings.psalm.title },
      ...(readings.second ? { second: { cite: readings.second.cite, title: readings.second.title } } : {}),
      gospel: { cite: readings.gospel.cite, title: readings.gospel.title },
      representative: readings.representative,
      source: readings.source,
    },
  });
}
