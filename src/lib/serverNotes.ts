// Small notes the server keeps for itself in the audio bucket, so that every
// copy of the server shares them. (Vercel runs many copies, and what one holds in
// memory the others can't see.) They hold what new audio has cost today.
//
// Without SUPABASE_SERVICE_ROLE_KEY each copy keeps its own notes in memory.

import { serviceDb } from "./serviceDb";

const BUCKET = "tts-cache";
const memory = new Map<string, string>();

export async function writeNote(path: string, value: unknown): Promise<boolean> {
  return put(path, value, true);
}

async function put(path: string, value: unknown, replace: boolean): Promise<boolean> {
  const db = serviceDb();
  const body = JSON.stringify(value);
  if (!db) {
    if (!replace && memory.has(path)) return false;
    memory.set(path, body);
    return true;
  }
  try {
    const { error } = await db.storage.from(BUCKET).upload(path, Buffer.from(body), {
      contentType: "application/json",
      upsert: replace,
      cacheControl: "0",
    });
    return !error;
  } catch {
    return false;
  }
}

export async function removeNote(path: string): Promise<void> {
  const db = serviceDb();
  if (!db) { memory.delete(path); return; }
  try { await db.storage.from(BUCKET).remove([path]); } catch { /* best effort */ }
}

/** The names of the notes in a folder, or null when they can't be read. */
export async function listNotes(folder: string): Promise<string[] | null> {
  const db = serviceDb();
  if (!db) {
    return [...memory.keys()].filter((k) => k.startsWith(`${folder}/`)).map((k) => k.slice(folder.length + 1));
  }
  const PAGE = 1000;
  const names: string[] = [];
  try {
    for (let offset = 0; offset < 10 * PAGE; offset += PAGE) {
      const { data, error } = await db.storage.from(BUCKET).list(folder, { limit: PAGE, offset });
      if (error || !data) return null;
      names.push(...data.map((f) => f.name));
      if (data.length < PAGE) return names;
    }
    return null; // far more than a real day makes
  } catch {
    return null;
  }
}
