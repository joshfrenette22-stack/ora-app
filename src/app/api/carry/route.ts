import { createHash, createHmac } from "node:crypto";
import { type NextRequest } from "next/server";
import { clean, newCode, readCode } from "@/lib/carried";
import { serviceDb } from "@/lib/serviceDb";

// The streak and playlist saved under a code, so they can be on more than one phone.
// The code is the only lock, so: the database holds only its fingerprint, the table
// opens only to the server's key, and wrong tries are limited (0004_carry.sql).

export const dynamic = "force-dynamic";

const MOST_BYTES = 100_000;
const DOES = ["new", "open", "save", "end"];

const reply = (body: object | null, status = 200) =>
  new Response(body && JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

const fingerprint = (code: string) => createHash("sha256").update(`ora-carry:${code}`).digest("hex");

/** Who's asking, for the limit on wrong tries: a scrambled address, never the address itself. */
function who(request: NextRequest): string {
  const address = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  // One home has a whole range of the longer addresses.
  const home = address.includes(":") ? address.split(":").slice(0, 4).join(":") : address;
  return createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").update(home).digest("hex").slice(0, 32);
}

interface Row { state: string; version?: number; data?: unknown }

/** Null when codes aren't switched on: no server key, or the database step hasn't been run. */
async function carry(args: { p_do: string; p_id?: string; p_who?: string; p_version?: number; p_data?: object | null }): Promise<Row | null> {
  const db = serviceDb();
  if (!db) return null;
  const { data, error } = await db.rpc("carry", { p_id: null, p_who: null, p_version: null, p_data: null, ...args });
  if (!error) return data as Row;
  if (error.code === "PGRST202") return null;
  throw new Error(error.message);
}

/** Are codes switched on? 501: no server key here. 503: the database step hasn't been run. */
export async function GET() {
  if (!serviceDb()) return reply(null, 501);
  try {
    return (await carry({ p_do: "ready" })) ? reply(null, 204) : reply(null, 503);
  } catch {
    return reply(null, 502);
  }
}

export async function POST(request: NextRequest) {
  const text = await request.text();
  if (text.length > MOST_BYTES) return reply(null, 413);
  let body: { do?: string; code?: unknown; version?: unknown; data?: unknown } | null;
  try { body = JSON.parse(text); } catch { return reply(null, 400); }

  const what = body?.do ?? "";
  const code = what === "new" ? newCode() : readCode(body?.code);
  if (!DOES.includes(what) || !code) return reply(null, 400);

  try {
    const row = await carry({
      p_do: what,
      p_id: fingerprint(code),
      p_who: who(request),
      p_version: Number.isInteger(body?.version) ? (body?.version as number) : 0,
      // Only days and prayers get in, so nothing else can be stored here.
      p_data: what === "new" || what === "save" ? clean(body?.data) : null,
    });
    if (!row) return reply(null, 503);
    return reply(what === "new" && row.state === "ok" ? { ...row, code } : row);
  } catch (error) {
    console.error("carry:", error instanceof Error ? error.message : error);
    return reply(null, 502);
  }
}
