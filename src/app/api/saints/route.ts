import { type NextRequest } from "next/server";
import { parseDate } from "@/lib/liturgical";
import { saintOfDay } from "@/lib/saintOfDay";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  return Response.json(await saintOfDay(parseDate(request.nextUrl.searchParams.get("date"))));
}
