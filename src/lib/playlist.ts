// The user's own order of prayers, kept on the phone.

const KEY = "ora-playlist";
const EVENT = "ora-playlist-change";

/** Null when this phone has never had a playlist. */
export function savedPlaylist(): string[] | null {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return Array.isArray(list) ? list : null;
  } catch { return null; }
}

export function savePlaylist(ids: string[]) {
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* storage may be unavailable */ }
  window.dispatchEvent(new Event(EVENT));
}

export function onPlaylistChange(listener: () => void): () => void {
  const onStorage = (e: StorageEvent) => { if (e.key === KEY) listener(); };
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}
