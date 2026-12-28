// Keeps the days prayed and the playlist the same on every phone with the same code.
// Each phone keeps its own copy and works from it, so nothing here is needed to pray:
// with no signal, or with the server's side not set up, a phone catches up later.

import { clean, merge, NOTHING, readCode, same, type Carried } from "./carried";
import { getStreak, onJourneyChange, savedDays, saveDays } from "./journey";
import { onPlaylistChange, savedPlaylist, savePlaylist } from "./playlist";

const KEY = "ora-carry";
const EVENT = "ora-carry-change";

interface Link {
  code: string;
  /** The saved copy as this phone last saw it. */
  base: Carried;
  /** When this phone last caught up. */
  at: number;
}

type Answer =
  | { state: "ok" | "changed"; version: number; data?: unknown; code?: string }
  | { state: "unknown" | "wait" | "ended" };

// ── What the screen shows ───────────────────────────────────────────────────

export interface CarryState { code: string | null; at: number; behind: boolean; ended: boolean }

const NONE: CarryState = { code: null, at: 0, behind: false, ended: false };
let behind = false;
let shown: { raw: string | null; behind: boolean; state: CarryState } = { raw: null, behind: false, state: NONE };

const raw = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

function link(): Link | null {
  try {
    const saved = JSON.parse(raw() ?? "null");
    return saved?.code ? { code: saved.code, base: clean(saved.base), at: saved.at ?? 0 } : null;
  } catch { return null; }
}

function setLink(value: Link | { ended: true } | null) {
  try {
    if (value) localStorage.setItem(KEY, JSON.stringify(value));
    else localStorage.removeItem(KEY);
  } catch { /* storage may be unavailable */ }
  window.dispatchEvent(new Event(EVENT));
}

function setBehind(value: boolean) {
  behind = value;
  window.dispatchEvent(new Event(EVENT));
}

export function carryState(): CarryState {
  const now = raw();
  if (now !== shown.raw || behind !== shown.behind) {
    const on = link();
    shown = { raw: now, behind, state: on ? { code: on.code, at: on.at, behind, ended: false } : { ...NONE, ended: !!now?.includes('"ended"') } };
  }
  return shown.state;
}

export const noCarry = () => NONE;

export function onCarryChange(listener: () => void): () => void {
  window.addEventListener(EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

// ── Talking to the server ───────────────────────────────────────────────────

/** Whether codes are switched on yet (they need the database step). */
export const carryReady = () => fetch("/api/carry", { cache: "no-store" }).then((r) => r.status === 204, () => false);

async function ask(body: object): Promise<Answer> {
  // The code goes in the body: an address can end up in logs.
  const response = await fetch("/api/carry", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`carry: ${response.status}`);
  return response.json();
}

const mine = () => ({ days: clean({ days: savedDays() }).days, playlist: savedPlaylist() });

let writing = false;
function write(both: Carried) {
  const here = mine();
  writing = true;
  try {
    if (!same(here.days, both.days)) saveDays(both.days);
    if (!same(here.playlist ?? [], both.playlist)) savePlaylist(both.playlist);
  } finally { writing = false; }
}

// A playlist being prayed isn't changed under the person praying it.
const praying = () => { try { return navigator.mediaSession.playbackState !== "none"; } catch { return false; } };

async function catchUpOnce() {
  const start = link();
  if (!start || praying()) return;
  const { code } = start;
  let answer = await ask({ do: "open", code });
  for (let tries = 0; tries < 5; tries++) {
    const now = link();
    if (now?.code !== code) return; // stopped while we were asking
    if (answer.state === "ended") return setLink({ ended: true });
    // "unknown" would be the server's mistake, so the code stays and is tried again.
    if (answer.state !== "ok" && answer.state !== "changed") break;
    const theirs = clean(answer.data);
    const both = merge(now.base, mine(), theirs);
    write(both);
    // From here on, only what this phone still has to send differs from the base.
    setLink({ code, base: theirs, at: now.at });
    if (!same(both, theirs)) {
      answer = await ask({ do: "save", code, version: answer.version, data: both });
      if (answer.state !== "ok") continue;
      if (link()?.code !== code) return;
    }
    setLink({ code, base: both, at: Date.now() });
    return setBehind(false);
  }
  throw new Error("carry: later");
}

let running: Promise<void> | undefined;
let again = false;

/** Bring this phone and the saved copy together. Never throws: it says it's behind and tries later. */
export function catchUp(): Promise<void> {
  if (running) { again = true; return running; }
  running = (async () => {
    do {
      again = false;
      await catchUpOnce().catch(() => setBehind(true));
    } while (again);
  })().finally(() => { running = undefined; });
  return running;
}

/** Catch up when the app is opened, when the signal returns, and after each change. */
export function keepCarrying(): () => void {
  let soon: ReturnType<typeof setTimeout> | undefined;
  const go = () => { clearTimeout(soon); soon = undefined; if (link()) void catchUp(); };
  const changed = () => { if (!writing && link()) { clearTimeout(soon); soon = setTimeout(go, 2000); } };
  const seen = () => { if (!document.hidden || soon) go(); };
  const off = [onJourneyChange(changed), onPlaylistChange(changed)];
  document.addEventListener("visibilitychange", seen);
  window.addEventListener("online", go);
  go();
  return () => {
    clearTimeout(soon);
    off.forEach((stop) => stop());
    document.removeEventListener("visibilitychange", seen);
    window.removeEventListener("online", go);
  };
}

// ── What the person can do ──────────────────────────────────────────────────

/** Get a code for what's on this phone. */
export async function makeCode(): Promise<"ok" | "wait" | "later"> {
  const data = clean({ ...mine() });
  try {
    const answer = await ask({ do: "new", data });
    if (answer.state !== "ok" || !answer.code) return "wait";
    setLink({ code: answer.code, base: data, at: Date.now() });
    setBehind(false);
    return "ok";
  } catch { return "later"; }
}

export interface Joined { streak: number; there: number; here: number }

/** Put this phone on a code from another one. What both phones had is kept. */
export async function joinCode(typed: string): Promise<Joined | "typo" | "unknown" | "ended" | "wait" | "later"> {
  const code = readCode(typed);
  if (!code) return "typo";
  try {
    const answer = await ask({ do: "open", code });
    if (answer.state !== "ok") return answer.state === "changed" ? "later" : answer.state;
    const there = clean(answer.data).playlist;
    const here = savedPlaylist() ?? [];
    setLink({ code, base: NOTHING, at: 0 });
    await catchUp();
    const together = savedPlaylist() ?? [];
    return { streak: getStreak(), there: there.length, here: here.length && there.length ? together.length - there.length : 0 };
  } catch { return "later"; }
}

/** Take this phone off its code, or turn the code off for every phone. What's on the phone stays. */
export async function stopCarrying(everywhere: boolean): Promise<"ok" | "later"> {
  const on = link();
  if (on && everywhere) {
    try {
      const answer = await ask({ do: "end", code: on.code });
      // Say it's off only when the server says so.
      if (answer.state !== "ended") return "later";
    } catch { return "later"; }
  }
  setLink(null);
  setBehind(false);
  return "ok";
}
