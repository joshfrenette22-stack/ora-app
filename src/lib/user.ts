import { supabase } from "./supabase";

const STORAGE_KEY = "ora_user_name";

/** Get the user's display name (from localStorage cache first, then Supabase). */
export function getCachedName(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(STORAGE_KEY);
}

export function cacheName(name: string | null) {
  if (name) localStorage.setItem(STORAGE_KEY, name);
  else localStorage.removeItem(STORAGE_KEY);
}

// Share anonymous signup between simultaneous name saves and prayer logs. A
// network failure must never replace a signed-in account with a fresh guest.
async function getOrCreateUser() {
  const { data, error } = await supabase.auth.getUser();
  if (data.user) return data.user;
  if (error && error.name !== "AuthSessionMissingError") throw error;
  const result = await supabase.auth.signInAnonymously();
  if (result.error) throw result.error;
  return result.data.user;
}

let starting: ReturnType<typeof getOrCreateUser> | undefined;
export function ensureSession() {
  starting ??= getOrCreateUser().finally(() => { starting = undefined; });
  return starting;
}

/** Save display name locally and to the current guest or signed-in profile. */
export async function setUserName(name: string) {
  cacheName(name);
  if (!name) {
    const { data } = await supabase.auth.getSession();
    if (data.session) await supabase.from("profiles").update({ display_name: null }).eq("id", data.session.user.id);
    return;
  }
  const user = await ensureSession();
  if (user) await supabase.from("profiles").upsert({ id: user.id, display_name: name });
}
