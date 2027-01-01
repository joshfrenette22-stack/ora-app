import { createHmac } from "node:crypto";
import { serviceDb } from "@/lib/serviceDb";

// Use the same network boundary as carry, but a separate fingerprint for notes.
function who(request: Request, key: string): string {
  const address = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const home = address.includes(":") ? address.split(":").slice(0, 4).join(":") : address;
  return createHmac("sha256", key).update(`contact:${home}`).digest("hex").slice(0, 32);
}

const reply = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  let body: { note?: unknown } | null;
  try {
    body = await request.json();
  } catch {
    return reply(400);
  }
  const note = body?.note;
  if (typeof note !== "string" || !note.trim() || note.includes("\0")) return reply(400);
  // Count Unicode characters like Postgres, including a single character for an emoji.
  if (note.length > 8000 || Array.from(note).length > 4000) return reply(413);

  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) return reply(503);
  try {
    const db = serviceDb();
    if (!db) return reply(503);
    const { data, error } = await db.rpc("submit_contact_note", {
      p_who: who(request, key),
      p_note: note.trim(),
    });
    if (error || typeof data !== "boolean") return reply(503);
    return reply(data ? 204 : 429);
  } catch {
    return reply(503);
  }
}
