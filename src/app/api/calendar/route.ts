import { type NextRequest } from "next/server";
import { liturgicalForDate, feastsForMonth } from "@/lib/calendar";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const now = new Date();
  const params = request.nextUrl.searchParams;
  const year = Number(params.get("year")) || now.getUTCFullYear();
  const month = Number(params.get("month")) || now.getUTCMonth() + 1;
  // Each year is worked out in full and kept, so only years a person would open.
  if (!Number.isInteger(year) || !Number.isInteger(month) || Math.abs(year - now.getUTCFullYear()) > 50 || month < 1 || month > 12) {
    return Response.json({ error: "out of range" }, { status: 400 });
  }

  const [feasts, mid] = await Promise.all([
    feastsForMonth(year, month),
    liturgicalForDate(new Date(Date.UTC(year, month - 1, 15))),
  ]);

  return Response.json({
    year,
    month,
    season: { season: mid.season, color: mid.color, label: mid.label },
    feasts,
  });
}
