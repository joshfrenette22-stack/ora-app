import { type NextRequest } from "next/server";
import { parseDate, badgeSeason } from "@/lib/liturgical";
import { saintOfDay } from "@/lib/saintOfDay";
import type { SaintDay } from "@/lib/dayTypes";
import { getDailyReadings } from "@/lib/usccb";

export const dynamic = "force-dynamic";

// A small pool of armour-of-God / prayer-warrior verses for the daily hero.
const VERSES = [
  { text: "Put on the full armour of God, that you may be able to stand against the wiles of the devil.", cite: "Ephesians 6 · 11" },
  { text: "Watch ye, stand fast in the faith, do manfully, and be strengthened.", cite: "1 Corinthians 16 · 13" },
  { text: "The Lord is my light and my salvation, whom shall I fear?", cite: "Psalm 27 · 1" },
  { text: "Be nothing solicitous; but in every thing, by prayer let your petitions be made known to God.", cite: "Philippians 4 · 6" },
  { text: "They that hope in the Lord shall renew their strength; they shall take wings as eagles.", cite: "Isaiah 40 · 31" },
];

/**
 * "Today in the Church": who is kept today, what the day asks, and the season. Every
 * word comes from the checked lives and the calendar rules, so it reads the same each time.
 */
function todayInChurch(day: SaintDay): { label: string; text: string }[] {
  const first = day.entries[0];
  const others = day.entries.slice(1).map((e) => e.name);
  return [
    first
      ? { label: day.rankLabel, text: `${first.name}. ${first.line}${others.length ? ` You may also remember ${others.join(" or ")}.` : ""}` }
      : { label: day.rankLabel, text: `${day.name}.` },
    ...day.rules.map((text) => ({ label: "Today", text })),
    { label: day.label, text: day.note },
    ...(first ? [{ label: "Pray today", text: first.pray }] : []),
  ];
}

export async function GET(request: NextRequest) {
  const date = parseDate(request.nextUrl.searchParams.get("date"));
  const [day, readings] = await Promise.all([saintOfDay(date), getDailyReadings(date)]);
  const first = day.entries[0];

  return Response.json({
    date: day.date,
    liturgical: { season: day.season, color: day.color, label: day.label, name: day.name, rank: day.rank, badgeSeason: badgeSeason(day.color) },
    verse: VERSES[date.getUTCDate() % VERSES.length],
    saint: {
      name: day.name,
      title: first ? [first.role, first.dates].filter(Boolean).join(" · ") || first.line : day.label,
      rank: day.rank,
      rankLabel: day.rankLabel,
      hasLife: !!first,
      color: day.color,
    },
    church: todayInChurch(day),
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
