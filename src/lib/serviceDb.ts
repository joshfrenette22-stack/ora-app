// Supabase with the server's own key (server-side only). Everything the app
// writes for itself goes through here, so the public key never needs the right
// to write. Null when SUPABASE_SERVICE_ROLE_KEY isn't set.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null | undefined;

export function serviceDb(): SupabaseClient | null {
  if (client !== undefined) return client;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  client = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
  return client;
}
