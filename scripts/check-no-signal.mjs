// Checks that Ora opens with no signal: runs the real public/sw.js against a pretend
// site, takes the signal away, and opens every page and every text of the week again.
// Run with: node scripts/check-no-signal.mjs   (Node 22.15+; no install needed)

import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import vm from "node:vm";
import "./ts-hooks.mjs";

const STUBS = {
  romcal: "export default { calendarFor: async () => [] };",
  "@supabase/supabase-js": `export const createClient = () => ({
    auth: { getUser: async () => ({ data: { user: { id: "someone" } } }) },
    from: () => ({ insert: async (rows) => globalThis.insertRows(rows) }),
  });`,
  "next/server": "export class NextRequest extends Request { get nextUrl() { return new URL(this.url); } }",
};
registerHooks({
  resolve: (specifier, context, next) => specifier in STUBS
    ? { url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`, shortCircuit: true }
    : next(specifier, context),
});
const { NextRequest } = await import("next/server");
const { GET: day } = await import("../src/app/api/day/route.ts");

const SITE = "https://ora.test";
const code = readFileSync(new URL("../public/sw.js", import.meta.url), "utf8");

// ── A pretend phone and site ──
let signal = true;
let build = 1;
const asked = [];
const stores = new Map();
const href = (key) => new URL(typeof key === "string" ? key : key.url, SITE).href;
const cacheOf = (map) => ({
  match: async (key) => map.get(href(key))?.clone(),
  put: async (key, response) => void map.set(href(key), response),
  delete: async (key) => map.delete(href(key)),
  keys: async () => [...map.keys()].map((url) => ({ url })),
});
const caches = {
  open: async (name) => cacheOf(stores.get(name) ?? stores.set(name, new Map()).get(name)),
  match: async (key) => { for (const map of stores.values()) { const hit = map.get(href(key)); if (hit) return hit.clone(); } },
  keys: async () => [...stores.keys()],
  delete: async (name) => stores.delete(name),
};
async function site(input) {
  const { pathname, search } = new URL(href(input));
  if (!signal) throw new TypeError("Failed to fetch");
  asked.push(pathname + search);
  if (pathname === "/api/day") return day(new NextRequest(href(input)));
  if (pathname.endsWith(".css")) return new Response("@font-face{src:url(../media/ora.woff2)}");
  if (pathname.startsWith("/_next/") || pathname.startsWith("/api/") || pathname.startsWith("/bible/text/") || pathname.endsWith(".webp")) return new Response(`${pathname}${search} build ${build}`);
  return new Response(`<link href="/_next/static/chunks/a${build}.css"><script src="/_next/static/chunks/p${build}.js"></script>${pathname} build ${build}`);
}
function worker(id) {
  const on = {};
  const self = { location: new URL(`${SITE}/sw.js?v=${id}`), addEventListener: (type, run) => { on[type] = run; }, skipWaiting() {}, clients: { claim: async () => {} } };
  vm.runInNewContext(code, { self, caches, fetch: site, Response, Request, URL, URLSearchParams, setTimeout, Promise, Set, Object, Date });
  return {
    open: async (path, mode = "cors") => {
      let answer;
      on.fetch({ request: { url: href(path), method: "GET", mode }, respondWith: (r) => { answer = r; } });
      return answer ? (await answer).text() : site(path).then((r) => r.text());
    },
    keep: async (today) => {
      let work, told;
      on.message({ data: { type: "keep", today }, waitUntil: (p) => { work = p; }, source: { postMessage: (m) => { told = m; } } });
      await work;
      return told?.through;
    },
  };
}

// ── The page list is complete ──
const pages = readdirSync(new URL("../src/app", import.meta.url), { recursive: true })
  .filter((f) => /(^|\/)page\.tsx$/.test(f))
  // An old address that only sends the reader on isn't a page to keep.
  .filter((f) => !/function MovedPage\b/.test(readFileSync(new URL(`../src/app/${f}`, import.meta.url), "utf8")))
  .map((f) => `/${f.replace(/\/?page\.tsx$/, "")}`).sort();
assert.deepEqual([...vm.runInNewContext(`${code.match(/const PAGES = \[[^\]]+\]/)[0]}; PAGES`)].sort(), pages, "sw.js lists every page");

// ── A week is kept, then the signal goes ──
const TODAY = "2027-03-24"; // the Triduum: days with several Masses, and a Saturday
const first = worker("one");
assert.equal(await first.keep(TODAY), "2027-03-30");
const size = [...stores.get("ora-one")].filter(([url]) => url.includes("/api/"));
const bytes = (await Promise.all(size.map(async ([, r]) => (await r.clone().text()).length))).reduce((a, b) => a + b, 0);

signal = false;
for (const page of pages) assert.match(await first.open(`${page}?date=2027-03-26`, "navigate"), new RegExp(`${page} build 1$`));
for (const file of ["/_next/static/chunks/p1.js", "/_next/static/chunks/a1.css", "/_next/static/media/ora.woff2"]) assert.ok(await first.open(file));
const paths = ["2027-03-24", "2027-03-27", "2027-03-28", "2027-03-30"].flatMap((d) => [
  `/api/today?date=${d}`, `/api/saints?date=${d}`, `/api/readings?date=${d}`, `/api/calendar?upcoming=${d}`,
  ...["readings", "morning", "midmorning", "midday", "midafternoon", "evening", "night"].map((h) => `/api/hours?date=${d}&hour=${h}`),
]);
for (const path of [...paths, "/api/readings?date=2027-03-28&mass=vigil", "/api/calendar?year=2027&month=3"]) {
  const text = JSON.parse(await first.open(path));
  assert.ok(!text.error, path);
}
assert.match(JSON.parse(await first.open("/api/readings?date=2027-03-26")).gospel.cite, /Jn 18/);
await assert.rejects(first.open("/api/today?date=2027-05-01"), "a day that isn't kept says so");

// ── Tomorrow only the new day is fetched, and old days go ──
signal = true;
asked.length = 0;
assert.equal(await first.keep("2027-03-26"), "2027-04-01");
assert.deepEqual(asked, ["/api/day?date=2027-03-31", "/api/day?date=2027-04-01"]);
assert.ok(!stores.get("ora-one").has(`${SITE}/api/today?date=2027-03-24`));
assert.ok(stores.get("ora-one").has(`${SITE}/api/hours?date=2027-03-25&hour=night`), "last night's Night Prayer stays");

// ── A new version: the old copy serves until the new one is whole ──
build = 2;
const second = worker("two");
await first.open("/bible/text/john.json");
signal = false;
await second.keep("2027-03-26");
assert.match(await second.open("/pray", "navigate"), /build 1$/);
signal = true;
assert.match(await second.open("/pray", "navigate"), /build 2$/);
await second.keep("2027-03-26");
assert.deepEqual([...stores.keys()], ["ora-two"]);
signal = false;
assert.match(await second.open("/pray", "navigate"), /build 2$/);
assert.match(await second.open("/bible/text/john.json"), /build 2$/, "a book opened once stays through an update");
await assert.rejects(second.open("/bible/text/luke.json"), "a book never opened says so");

// ── A picture not seen at this size falls back to the whole one ──
signal = true;
await second.open("/illustrations/section-rosary.webp");
signal = false;
assert.match(await second.open("/_next/image?url=%2Fillustrations%2Fsection-rosary.webp&w=828&q=75"), /^\/illustrations/);

// ── Prayers said with no signal are counted once, later ──
const held = new Map();
globalThis.localStorage = { getItem: (k) => held.get(k) ?? null, setItem: (k, v) => void held.set(k, v), removeItem: (k) => void held.delete(k) };
Object.defineProperty(globalThis, "navigator", { value: { get onLine() { return signal; } }, configurable: true });
const counted = [];
globalThis.insertRows = (rows) => {
  if (!signal) return { error: { message: "TypeError: Failed to fetch" }, status: 0 };
  counted.push(...rows.map((r) => r.prayer_name));
  return { error: null, status: 201 };
};
const { logPrayer, sendWaitingPrayers } = await import("../src/lib/prayers.ts");
await logPrayer({ prayer_type: "prayer", prayer_name: "one" });
await logPrayer({ prayer_type: "prayer", prayer_name: "two" });
await sendWaitingPrayers();
assert.deepEqual(counted, []);
signal = true;
await Promise.all([sendWaitingPrayers(), sendWaitingPrayers()]);
await logPrayer({ prayer_type: "prayer", prayer_name: "three" });
assert.deepEqual(counted.sort(), ["one", "three", "two"]);
assert.equal(held.size, 0);

console.log(`OK: ${pages.length} pages and a week of prayers open with no signal (${Math.round(bytes / 1024)} KB of texts for 7 days).`);
