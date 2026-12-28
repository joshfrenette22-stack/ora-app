import { type NextRequest } from "next/server";
import { hourOfDay, isHourKey } from "@/lib/hours";
import { parseDate } from "@/lib/liturgical";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const hour = request.nextUrl.searchParams.get("hour");
  if (!isHourKey(hour)) return Response.json({ error: "Unknown hour" }, { status: 400 });
  return Response.json(await hourOfDay(parseDate(request.nextUrl.searchParams.get("date")), hour));
}
