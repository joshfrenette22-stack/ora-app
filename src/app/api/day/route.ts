import { NextRequest } from "next/server";
import { HOUR_KEYS } from "@/lib/hoursTypes";
import { parseDate } from "@/lib/liturgical";
import { massDay } from "@/lib/massReadings";
import { GET as calendar } from "../calendar/route";
import { GET as hours } from "../hours/route";
import { GET as readings } from "../readings/route";
import { GET as saints } from "../saints/route";
import { GET as today } from "../today/route";

export const dynamic = "force-dynamic";

/**
 * Everything the pages ask for on one day, under the addresses they ask for it at.
 * public/sw.js keeps the week ahead on the phone with one request a day.
 */
export async function GET(request: NextRequest) {
  const day = parseDate(request.nextUrl.searchParams.get("date"));
  const date = day.toISOString().slice(0, 10);
  const tomorrow = new Date(+day + 86_400_000).toISOString().slice(0, 10);
  const [year, month] = date.split("-").map(Number);
  const masses = massDay(date)?.masses.flatMap((m) => m.key ?? []) ?? [];

  const asked: [string, (request: NextRequest) => Promise<Response>][] = [
    [`/api/today?date=${date}`, today],
    [`/api/saints?date=${date}`, saints],
    [`/api/readings?date=${date}`, readings],
    ...masses.map((key): [string, typeof readings] => [`/api/readings?date=${date}&mass=${key}`, readings]),
    // On a Saturday the evening Mass is Sunday's.
    ...(day.getUTCDay() === 6 ? [[`/api/readings?date=${tomorrow}&mass=vigil`, readings] as [string, typeof readings]] : []),
    ...Object.values(HOUR_KEYS).map((key): [string, typeof hours] => [`/api/hours?date=${date}&hour=${key}`, hours]),
    [`/api/calendar?upcoming=${date}`, calendar],
    [`/api/calendar?year=${year}&month=${month}`, calendar],
  ];
  const texts = await Promise.all(asked.map(async ([path, get]) => {
    const response = await get(new NextRequest(new URL(path, request.url)));
    return [path, await response.json()] as const;
  }));
  return Response.json(Object.fromEntries(texts));
}
