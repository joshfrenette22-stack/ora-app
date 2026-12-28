// Checks that a streak and playlist stay the same on every phone with the same code:
// runs the real app code of several pretend phones against the real /api/carry.
// Run with: node scripts/check-two-phones.mjs   (Node 22.15+; no install needed)
//
// The database is a stand-in, unless ORA_PG names a throwaway Postgres where
// supabase/migrations/0004_carry.sql has been run: ORA_PG="-h /tmp -p 5544 -U postgres"

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { registerHooks } from "node:module";
import "./ts-hooks.mjs";

const STUBS = {
  "@supabase/supabase-js": "export const createClient = () => ({ rpc: (name, args) => globalThis.rpc(name, args) });",
  "next/server": "export class NextRequest extends Request {}",
};
registerHooks({
  resolve: (specifier, context, next) => specifier in STUBS
    ? { url: `data:text/javascript,${encodeURIComponent(STUBS[specifier])}`, shortCircuit: true }
    : next(specifier, context),
});
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://db.test";
process.env.SUPABASE_SERVICE_ROLE_KEY = "a test, not a key";

// ── The database ──
const rows = new Map();
const tries = new Map();
function standIn({ p_do, p_id, p_who, p_version, p_data }) {
  if (p_do === "ready") return { state: "ready" };
  const mine = tries.get(p_who) ?? tries.set(p_who, { wrong: 0, made: 0 }).get(p_who);
  if (mine.wrong >= 20) return { state: "wait" };
  if (p_do === "new") {
    if (mine.made++ >= 10) return { state: "wait" };
    rows.set(p_id, { version: 1, data: p_data });
    return { state: "ok", version: 1 };
  }
  const row = rows.get(p_id);
  if (!row) { mine.wrong++; return { state: "unknown" }; }
  if (row.data === null) return { state: "ended" };
  if (p_do === "end") { row.data = null; return { state: "ended" }; }
  if (p_do === "open") return { state: "ok", ...row };
  if (row.version !== p_version) return { state: "changed", ...row };
  rows.set(p_id, { version: ++row.version, data: p_data });
  return { state: "ok", version: row.version };
}
const quote = (value) => value === null ? "null" : `'${String(typeof value === "object" ? JSON.stringify(value) : value).replaceAll("'", "''")}'`;
function postgres(a) {
  const out = execFileSync("psql", [...process.env.ORA_PG.split(" "), "-AtqX", "-v", "ON_ERROR_STOP=1", "-c", "set role service_role",
    "-c", `select public.carry(${[a.p_do, a.p_id, a.p_who, a.p_version, a.p_data].map(quote).join(",")})`]);
  return JSON.parse(out);
}
let installed = true;
const stored = [];
globalThis.rpc = async (name, args) => {
  assert.equal(name, "carry");
  // The database finds the function by the values it's given, so none can be missing.
  assert.deepEqual(Object.keys(JSON.parse(JSON.stringify(args))).sort(), ["p_data", "p_do", "p_id", "p_version", "p_who"]);
  if (!installed) return { data: null, error: { code: "PGRST202", message: "not found" } };
  stored.push(JSON.stringify(args));
  return { data: structuredClone(process.env.ORA_PG ? postgres(args) : standIn(JSON.parse(JSON.stringify(args)))), error: null };
};

const { NextRequest } = await import("next/server");
const { GET, POST } = await import("../src/app/api/carry/route.ts");
const { getDay, getStreak, markPrayed, unmarkPrayed } = await import("../src/lib/journey.ts");
const { savedPlaylist, savePlaylist } = await import("../src/lib/playlist.ts");
const { clean, merge, newCode, readCode, showCode } = await import("../src/lib/carried.ts");

// ── The phones: each has its own storage, signal and copy of the app ──
let on; // the phone in hand
let loses = 0; // which answer to lose on the way back, counting from 1
let blocked = false; // nothing can be saved
const sent = [];
globalThis.window = Object.assign(new EventTarget());
Object.defineProperty(globalThis, "localStorage", { get: () => on.storage });
Object.defineProperty(globalThis, "navigator", { value: { mediaSession: { playbackState: "none" } }, configurable: true });
const call = (body, address = "203.0.113.7") => POST(new NextRequest("https://ora.test/api/carry", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body), headers: { "x-forwarded-for": address } }));
globalThis.fetch = async (path, init) => {
  if (!on.signal) throw new TypeError("Failed to fetch");
  assert.equal(path, "/api/carry");
  if (!init.method) return GET();
  if (blocked && init.body.includes('"save"')) throw new TypeError("Failed to fetch");
  sent.push(init.body);
  const answer = await call(init.body, on.address);
  if (loses > 0 && loses-- === 1) throw new TypeError("Failed to fetch");
  return answer;
};
let count = 0;
async function phone() {
  const held = new Map();
  const it = { signal: true, address: `198.51.100.${++count}`, storage: { getItem: (k) => held.get(k) ?? null, setItem: (k, v) => void held.set(k, String(v)), removeItem: (k) => void held.delete(k) } };
  it.app = await import(`../src/lib/carry.ts?phone=${count}`);
  return it;
}
const at = async (which, work) => { on = which; return work(which.app); };
const sees = (which) => { on = which; return { days: clean({ days: JSON.parse(on.storage.getItem("ora-journey") ?? "{}") }).days, playlist: savedPlaylist() ?? [] }; };
const both = async (...phones) => { for (let i = 0; i < 2; i++) for (const p of phones) await at(p, (app) => app.catchUp()); };

const DAY = (n) => `2027-01-${String(n).padStart(2, "0")}`;

// ── The code ──
const code = newCode();
assert.equal(readCode(showCode(code)), code);
assert.equal(readCode(` ${showCode(code).toLowerCase()} `), code);
assert.equal(readCode("oil0-1234-abcd"), "0110" + "1234ABCD");
for (const wrong of ["", "ABCD", "ABCD-ABCD-ABCDE", "UBCD-ABCD-ABCD", null, 5]) assert.equal(readCode(wrong), null);
assert.equal(new Set(Array.from({ length: 5000 }, newCode)).size, 5000);

// ── Before the database step, and without the server's key: nothing changes for anyone ──
const a = await phone(), b = await phone();
installed = false;
assert.equal((await GET()).status, 503);
await at(a, async (app) => {
  assert.equal(await app.carryReady(), false);
  markPrayed("rosary", DAY(1));
  assert.equal(await app.makeCode(), "later");
  assert.equal(app.carryState().code, null);
  assert.equal(getStreak(DAY(1)), 1);
});
installed = true;

// ── Two phones with a streak and a playlist each: neither loses anything ──
await at(a, async (app) => {
  a.storage.setItem("ora-confession", JSON.stringify({ at: 1, marks: { secret: true } }));
  for (const n of [2, 3, 5]) markPrayed("rosary", DAY(n));
  savePlaylist(["hail-mary", "hail-mary", "our-father"]);
  assert.equal(await app.carryReady(), true);
  assert.equal(await app.makeCode(), "ok");
});
const theCode = a.app.carryState().code;
await at(b, async (app) => {
  for (const n of [4, 5, 6]) markPrayed("hours", DAY(n));
  savePlaylist(["hail-mary", "memorare"]);
  assert.equal(await app.joinCode("ABC"), "typo");
  assert.equal(await app.joinCode(showCode(newCode())), "unknown");
  assert.equal(app.carryState().code, null);
  assert.deepEqual(await app.joinCode(showCode(theCode).toLowerCase()), { streak: 0, there: 3, here: 1 });
  assert.equal(getStreak(DAY(6)), 6, "the days join up into one streak");
  assert.deepEqual(getDay(DAY(5)).done, ["rosary", "hours"]);
  assert.deepEqual(savedPlaylist(), ["hail-mary", "hail-mary", "our-father", "memorare"]);
});
await both(a);
assert.deepEqual(sees(a), sees(b));

// ── A tick taken off and a prayer removed stay gone on both ──
await at(b, async (app) => {
  unmarkPrayed("rosary", DAY(5));
  savePlaylist(["memorare", "hail-mary"]);
  await app.catchUp();
});
await both(a, b);
assert.deepEqual(sees(a), sees(b));
on = a;
assert.deepEqual(getDay(DAY(5)).done, ["hours"]);
assert.deepEqual(savedPlaylist(), ["memorare", "hail-mary"]);

// ── No signal: both change things, and catch up later ──
b.signal = false;
await at(b, async (app) => {
  markPrayed("devotion", DAY(7));
  savePlaylist(["memorare", "hail-mary", "glory-be"]);
  await app.catchUp();
  assert.equal(app.carryState().behind, true);
  assert.equal(getStreak(DAY(7)), 7);
});
await at(a, async (app) => { markPrayed("readings", DAY(7)); savePlaylist(["hail-mary"]); await app.catchUp(); });
b.signal = true;
await both(b, a);
assert.deepEqual(sees(a), sees(b));
assert.equal(b.app.carryState().behind, false);
assert.deepEqual(getDay(DAY(7)).done, ["readings", "devotion"]);
assert.deepEqual(savedPlaylist(), ["hail-mary", "glory-be"]);

// ── The signal goes between hearing of a prayer and saving: taking it off elsewhere still holds ──
await at(b, async (app) => { savePlaylist(["hail-mary", "glory-be", "te-deum"]); await app.catchUp(); });
await at(a, async (app) => { markPrayed("rosary", DAY(8)); blocked = true; await app.catchUp(); blocked = false; });
assert.ok(savedPlaylist().includes("te-deum"));
await at(b, async (app) => { savePlaylist(["hail-mary", "glory-be"]); await app.catchUp(); });
await both(a, b);
assert.deepEqual(sees(a).playlist, ["hail-mary", "glory-be"]);
assert.deepEqual(sees(b).days[DAY(8)].done, ["rosary"]);

// ── A playlist being prayed is left alone until it's done ──
await at(a, async (app) => { savePlaylist(["hail-mary"]); await app.catchUp(); });
navigator.mediaSession.playbackState = "playing";
await both(b);
assert.deepEqual(savedPlaylist(), ["hail-mary", "glory-be"]);
navigator.mediaSession.playbackState = "none";
await both(b);
assert.deepEqual(savedPlaylist(), ["hail-mary"]);

// ── Three phones, 1,500 changes in any order, answers lost on the way: all end up the same ──
let seed = 7;
const random = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n); };
const c = await phone();
await at(c, (app) => app.joinCode(theCode));
const phones = [a, b, c];
const KEYS = ["readings", "rosary", "hours", "devotion"];
for (let i = 0; i < (process.env.ORA_PG ? 300 : 1500); i++) {
  on = phones[random(3)];
  on.signal = random(4) > 0;
  const list = savedPlaylist() ?? [];
  const what = random(5);
  if (what === 0) markPrayed(KEYS[random(4)], DAY(1 + random(28)));
  else if (what === 1) unmarkPrayed(KEYS[random(4)], DAY(1 + random(28)));
  else if (what === 2 && list.length < 12) savePlaylist([...list, `added-${i}`]);
  else if (what === 3 && list.length) savePlaylist(list.toSpliced(random(list.length), 1));
  if (random(2)) { loses = random(5) ? 0 : 1 + random(2); await on.app.catchUp(); loses = 0; }
}
for (const p of phones) p.signal = true;
await both(...phones);
assert.deepEqual(sees(a), sees(b));
assert.deepEqual(sees(b), sees(c));
assert.equal(new Set(sees(a).playlist).size, sees(a).playlist.length, "an answer lost on the way adds nothing twice");

// ── Two phones saving at the same moment ──
const base = clean({ days: {}, playlist: ["angelus"] });
assert.deepEqual(merge(base, { days: {}, playlist: ["angelus", "x"] }, clean({ playlist: ["angelus", "y"] })).playlist, ["angelus", "y", "x"]);
assert.deepEqual(merge(base, { days: {}, playlist: null }, base).playlist, ["angelus"], "a phone that never had a playlist removes nothing");

// ── Turning it off ──
await at(c, (app) => app.stopCarrying(false));
assert.equal(c.app.carryState().code, null);
const kept = sees(b);
await at(a, async (app) => assert.equal(await app.stopCarrying(true), "ok"));
await at(b, async (app) => {
  await app.catchUp();
  assert.deepEqual({ ...app.carryState(), at: 0 }, { code: null, at: 0, behind: false, ended: true });
  assert.equal(await app.joinCode(theCode), "ended");
});
assert.deepEqual(sees(b), kept, "each phone keeps what it has");

// ── A server that has never heard of the code: the phone keeps it and tries again ──
await at(b, async (app) => {
  assert.equal(await app.makeCode(), "ok");
  const { rpc } = globalThis;
  globalThis.rpc = async () => ({ data: { state: "unknown" }, error: null });
  await app.catchUp();
  assert.ok(app.carryState().code && app.carryState().behind);
  assert.equal(await app.stopCarrying(true), "later", "it's only said to be off once the server says so");
  assert.ok(app.carryState().code);
  globalThis.rpc = rpc;
  await app.catchUp();
  assert.equal(app.carryState().behind, false);
});

// ── Only days and prayers are stored, and nothing private is sent ──
const odd = await (await call({ do: "new", data: { days: { [DAY(1)]: { done: ["rosary", "<b>"], seconds: 1e9 }, bad: {} }, playlist: ["our-father", "<script>", 5], confession: "x" } })).json();
assert.deepEqual((await (await call({ do: "open", code: odd.code })).json()).data, { days: { [DAY(1)]: { done: ["rosary"], seconds: 86400 } }, playlist: ["our-father"] });
assert.equal((await call("{")).status, 400);
assert.equal((await call({ do: "drop", code: odd.code })).status, 400);
assert.equal((await call({ do: "new", data: "x".repeat(200_000) })).status, 413);
for (const text of [...sent, ...stored]) assert.ok(!/secret|confession/.test(text));
for (const text of stored) for (const it of [theCode, odd.code, "203.0.113.7", "198.51.100"]) assert.ok(!text.includes(it), "neither a code nor an address is stored");

// ── Guessing: 20 wrong tries an hour from one address, even with the right code after ──
const states = [];
for (let i = 0; i < 25; i++) states.push((await (await call({ do: "open", code: newCode() }, "192.0.2.1")).json()).state);
assert.deepEqual([states.indexOf("wait"), states.lastIndexOf("unknown")], [20, 19]);
assert.equal((await (await call({ do: "open", code: odd.code }, "192.0.2.1")).json()).state, "wait");
assert.equal((await (await call({ do: "open", code: odd.code }, "192.0.2.2")).json()).state, "ok");
const homes = [];
for (let i = 0; i < 12; i++) homes.push((await (await call({ do: "new" }, `2001:db8:1:2:${i}::1`)).json()).state);
assert.equal(homes.filter((s) => s === "ok").length, 10, "one home makes ten codes an hour");

console.log(`OK: three phones stay the same through ${sent.length} exchanges (${process.env.ORA_PG ? "real Postgres" : "stand-in database"}).`);
