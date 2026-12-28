// What public/sw.js has kept on this phone for when there's no signal.

const KEY = "ora-kept-through";
const EVENT = "ora-kept-change";

/** The last day whose readings and Hours are kept, or null when nothing is yet. */
export function keptThrough(): string | null {
  try { return localStorage.getItem(KEY); } catch { return null; }
}

function setKeptThrough(day: string | null) {
  try {
    if (day) localStorage.setItem(KEY, day);
    else localStorage.removeItem(KEY);
  } catch { /* storage may be unavailable */ }
  window.dispatchEvent(new Event(EVENT));
}

export function onKeptChange(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  return () => window.removeEventListener(EVENT, listener);
}

/** Keep every page and the week from `today` on. It only fetches what isn't kept yet. */
export async function keepWeekAhead(today: string) {
  const registration = await navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(process.env.NEXT_PUBLIC_BUILD_ID ?? "dev")}`);
  const worker = registration.installing ?? registration.waiting ?? registration.active;
  worker?.postMessage({ type: "keep", today });
}

export function listenForKept(): () => void {
  const onMessage = ({ data }: MessageEvent) => { if (data?.type === "kept") setKeptThrough(data.through); };
  navigator.serviceWorker.addEventListener("message", onMessage);
  return () => navigator.serviceWorker.removeEventListener("message", onMessage);
}

/** Drop the worker and all it keeps, for a clean start. */
export async function forgetKept() {
  setKeptThrough(null);
  if ("serviceWorker" in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.map((r) => r.unregister()));
  }
  if ("caches" in window) await Promise.all((await caches.keys()).map((name) => caches.delete(name)));
}
