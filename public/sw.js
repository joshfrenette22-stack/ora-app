// Keeps Ora working with no signal.
//
// Registered as /sw.js?v=<build id> (see NoSignal.tsx), so each deploy brings a new
// worker with its own cache. The cache before it stays until the new one is full:
// someone who loses their signal halfway through an update still has their prayers.
//
//   pages and the day's texts   from the network; the kept copy if that fails or is slow
//   scripts, styles, fonts      the kept copy (their names change when they do)
//   pictures                    kept once they've been seen
//   the Bible                   a book is kept once it's been opened
//   everything else             not touched (read-aloud, the version check, Supabase)

const BUILD = new URL(self.location.href).searchParams.get("v") || "dev";
const CACHE = `ora-${BUILD}`;

/** Every page of the app. `node scripts/check-no-signal.mjs` checks none is missing. */
const PAGES = [
  "/", "/pray", "/readings", "/bible", "/calendar", "/saints", "/hours", "/rosary", "/divine-mercy", "/holy-face",
  "/devotions", "/protection", "/confession", "/practice-love", "/playlist", "/settings",
  "/settings/voice", "/settings/you", "/settings/account", "/settings/terms", "/settings/code", "/settings/reminder", "/settings/privacy", "/settings/delete", "/settings/about", "/settings/credits", "/settings/contact",
];
const TEXTS = ["/api/today", "/api/readings", "/api/saints", "/api/hours", "/api/calendar"];
const DAYS_AHEAD = 7;
const SLOW_MS = 3000;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

/** A kept copy: this build's if there is one, else an earlier build's. */
async function kept(key) {
  const mine = await (await caches.open(CACHE)).match(key, { ignoreVary: true });
  return mine ?? caches.match(key, { ignoreVary: true });
}

async function keep(key, response) {
  if (response.status !== 200 || response.redirected) return;
  try { await (await caches.open(CACHE)).put(key, response); } catch { /* the phone is full */ }
}

/** From the network, or the kept copy when there's no signal or a poor one. */
async function freshOrKept(request, key, remember) {
  const fresh = fetch(request).then((response) => {
    if (remember) void keep(key, response.clone());
    return response;
  });
  const copy = await kept(key);
  if (!copy) return fresh;
  const slow = new Promise((resolve) => setTimeout(() => resolve(copy), SLOW_MS));
  return Promise.race([fresh.then((response) => (response.status >= 500 ? copy : response)), slow]).catch(() => copy);
}

async function keptOrFresh(request) {
  const copy = await kept(request);
  if (copy) return copy;
  try {
    const response = await fetch(request);
    void keep(request, response.clone());
    return response;
  } catch (error) {
    // A picture is asked for in the size that fits; the full one will do.
    const picture = new URL(request.url).searchParams.get("url");
    const full = picture && await kept(picture);
    if (full) return full;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname, search } = new URL(request.url);
  if (request.method !== "GET" || origin !== self.location.origin) return;
  if (request.mode === "navigate") {
    if (PAGES.includes(pathname)) event.respondWith(freshOrKept(request, pathname, false));
  } else if (/^\/_next\/(static\/|image$)|^\/bible\/text\/|^\/music\/|\.(webp|png|svg|jpg)$/.test(pathname)) {
    event.respondWith(keptOrFresh(request));
  } else if (TEXTS.includes(pathname)) {
    event.respondWith(freshOrKept(request, pathname + search, true));
  }
});

// ── Keeping the week ahead ──────────────────────────────────────────────────

const shift = (iso, days) => new Date(Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

async function get(path) {
  const response = await fetch(path);
  if (response.status !== 200 || response.redirected) throw new Error(`${path}: ${response.status}`);
  return response;
}

/** A page, with every script, style and font it needs. */
async function keepPage(cache, path) {
  const page = await get(path);
  const files = new Set((await page.clone().text()).match(/\/_next\/static\/[^"'\\\s<>)]+/g));
  for (const file of files) {
    if (await cache.match(file, { ignoreVary: true })) continue;
    const response = await get(file);
    if (/\.css\b/.test(file)) {
      for (const [, url] of (await response.clone().text()).matchAll(/url\(["']?([^"')]+)["']?\)/g)) {
        if (!url.startsWith("data:")) files.add(new URL(url, new URL(file, self.location.origin)).href);
      }
    }
    await cache.put(file, response);
  }
  await cache.put(path, page);
}

/** One day's readings, saint, seven hours and calendar, asked for together. */
async function keepDay(cache, date) {
  const texts = await (await get(`/api/day?date=${date}`)).json();
  for (const [path, text] of Object.entries(texts)) await cache.put(path, Response.json(text));
  await cache.put(`/api/day?date=${date}`, new Response(null));
}

async function keepAll(today) {
  const cache = await caches.open(CACHE);
  for (const path of PAGES) if (!(await cache.match(path, { ignoreVary: true }))) await keepPage(cache, path);
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const date = shift(today, i);
    if (!(await cache.match(`/api/day?date=${date}`))) await keepDay(cache, date);
  }
  // Yesterday stays: its Night Prayer is still being prayed after midnight.
  for (const { url } of await cache.keys()) {
    const date = new URL(url).searchParams.get("date");
    if (date && date < shift(today, -1)) await cache.delete(url);
  }
  for (const name of await caches.keys()) {
    if (name === CACHE) continue;
    // The books of the Bible opened so far with their engravings, and the music heard, are brought along, as they now stand.
    for (const { url } of await (await caches.open(name)).keys()) {
      if (/^\/(bible\/text|plates\/bible|music)\//.test(new URL(url).pathname) && !(await cache.match(url))) await cache.put(url, await get(url));
    }
    await caches.delete(name);
  }
  return shift(today, DAYS_AHEAD - 1);
}

let keeping;
self.addEventListener("message", (event) => {
  if (event.data?.type !== "keep") return;
  keeping ??= keepAll(event.data.today).finally(() => { keeping = undefined; });
  // If it fails, the signal went: the next time the app is opened it carries on.
  event.waitUntil(keeping.then((through) => event.source?.postMessage({ type: "kept", through }), () => {}));
});
