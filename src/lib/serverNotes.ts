// Small notes the server keeps for itself in the audio bucket, so that every
// copy of the server shares them. (Vercel runs many copies, and what one holds in
// memory the others can't see.) They hold the AI text already written for a day,
// who is writing it, and what new audio has cost today.
//
// Without SUPABASE_SERVICE_ROLE_KEY each copy keeps its own notes in memory.

import { serviceDb } from "./serviceDb";

const BUCKET = "tts-cache";
const memory = new Map<string, string>();

/** Read a note, or null when there is none. */
export async function readNote<T>(path: string): Promise<T | null> {
  const db = serviceDb();
  try {
    if (!db) return memory.has(path) ? (JSON.parse(memory.get(path)!) as T) : null;
    const { data, error } = await db.storage.from(BUCKET).download(path);
    if (error || !data) return null;
    return JSON.parse(await data.text()) as T;
  } catch {
    return null;
  }
}

export async function writeNote(path: string, value: unknown): Promise<boolean> {
  return put(path, value, true);
}

/**
 * True for the one caller that gets to do a job; false for everyone else, and
 * false when we can't tell, so a job that costs money is never done twice.
 */
export async function claim(path: string): Promise<boolean> {
  return put(path, { at: new Date().toISOString() }, false);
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
