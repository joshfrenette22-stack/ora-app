import { serviceDb } from "@/lib/serviceDb";

const reply = (status: number) =>
  new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  const token = /^Bearer +([^\s]+)$/i.exec(request.headers.get("authorization") ?? "")?.[1];
  if (!token) return reply(401);

  try {
    const db = serviceDb();
    if (!db) return reply(503);

    // Ask Auth to validate the token. Neither the request body nor a locally
    // decoded JWT can choose whose data the service role is allowed to erase.
    const { data: { user }, error } = await db.auth.getUser(token);
    if (error) return reply(error.status && error.status >= 500 ? 503 : 401);
    if (!user) return reply(401);

    // 0004 has no user links. The phone ends its shared copy by code before
    // calling us. A carry_tries fingerprint can cover many people on one network.
    // Delete logs first: deleting the auth user would otherwise set user_id to null.
    const logs = await db.from("prayer_logs").delete().eq("user_id", user.id);
    if (logs.error) return reply(503);
    const profile = await db.from("profiles").delete().eq("id", user.id);
    if (profile.error) return reply(503);

    // Leave Auth in place on database errors so the same user can retry.
    const deleted = await db.auth.admin.deleteUser(user.id);
    return reply(deleted.error ? 503 : 204);
  } catch {
    return reply(503);
  }
}
