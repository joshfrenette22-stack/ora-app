// The music under the voice: what the reader chose, and the one sound that plays it.
//
// An iPhone ignores a page that sets how loud a sound is, and stops sound made any other
// way when it locks. So the loudness is worked into the sound itself before it plays, and
// where the volume can't be turned the ending is a short piece that already dies away.

import { useSyncExternalStore } from "react";
import { MOODS, type Mood } from "./moods";
import { silentSound, wav } from "./silence";

// ── The choice, kept on this phone ──

export type MusicChoice = "matched" | Mood | "none";
export const LOUDNESS = [
  { key: "quiet", name: "Quiet", gain: 0.22 },
  { key: "medium", name: "Medium", gain: 0.38 },
  { key: "fuller", name: "Fuller", gain: 0.63 },
] as const;
export type Loudness = typeof LOUDNESS[number]["key"];
export interface MusicSetting { choice: MusicChoice; loud: Loudness }

const KEY = "pw-music";
const CHANGED = "pw-music-change";
const DEFAULT: MusicSetting = { choice: "matched", loud: "quiet" };

let held: { raw: string | null; setting: MusicSetting } = { raw: null, setting: DEFAULT };
export function musicSetting(): MusicSetting {
  let raw: string | null = null;
  try { raw = localStorage.getItem(KEY); } catch { return held.setting; }
  if (raw !== held.raw) {
    let kept: Partial<MusicSetting> = {};
    try { kept = JSON.parse(raw ?? "{}") ?? {}; } catch { /* as if never chosen */ }
    const known = kept.choice === "none" || MOODS.some((m) => m.key === kept.choice);
    held = { raw, setting: {
      choice: known ? kept.choice! : DEFAULT.choice,
      loud: LOUDNESS.some((l) => l.key === kept.loud) ? kept.loud! : DEFAULT.loud,
    } };
  }
  return held.setting;
}

export function setMusic(change: Partial<MusicSetting>) {
  const setting = { ...musicSetting(), ...change };
  try { localStorage.setItem(KEY, JSON.stringify(setting)); } catch { held = { raw: held.raw, setting }; }
  window.dispatchEvent(new Event(CHANGED));
}

function watch(changed: () => void) {
  window.addEventListener(CHANGED, changed);
  window.addEventListener("storage", changed);
  return () => { window.removeEventListener(CHANGED, changed); window.removeEventListener("storage", changed); };
}
export const useMusicSetting = () => useSyncExternalStore(watch, musicSetting, () => DEFAULT);

/** What is playing or would play, in words: "Matched" until something is being read. */
export const musicName = (choice: MusicChoice, matched: Mood | null) =>
  choice === "none" ? "None" : MOODS.find((m) => m.key === (choice === "matched" ? matched : choice))?.name ?? "Matched";

// ── The sound ──

const HZ = 24000;
const IN = 1.2, PAUSE = 0.5, CHANGE = 0.9, END = 3.5; // seconds to come in, to rest, to give way, to end

let audio: HTMLAudioElement | null = null;
let turns = false; // the volume can be turned on this device
let sound: { mood: Mood; samples: Float32Array } | null = null;
let on: { mood: Mood; loud: Loudness; url: string } | null = null;
let want: { mood: Mood; loud: Loudness; go: boolean } | null = null;
let fading: ReturnType<typeof setInterval> | undefined;
let loading = false;

function element(): HTMLAudioElement {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = "auto";
  audio.volume = 0.5;
  turns = audio.volume === 0.5;
  return audio;
}

/** Call it straight from the press that starts the voice: phones only let sound begin there. */
export function allowMusic(anyway = false) {
  if (typeof document === "undefined" || (!anyway && musicSetting().choice === "none")) return;
  const a = element();
  if (a.src) return;
  a.loop = true;
  a.src = silentSound();
  void a.play().catch(() => {});
}

function fade(to: number, seconds: number, then?: () => void) {
  clearInterval(fading);
  const a = element();
  if (!turns) { then?.(); return; }
  const from = a.volume, began = Date.now();
  fading = setInterval(() => {
    const k = Math.min(1, (Date.now() - began) / (seconds * 1000));
    a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k === 1) { clearInterval(fading); then?.(); }
  }, 40);
}

async function samplesOf(mood: Mood): Promise<Float32Array> {
  if (sound?.mood === mood) return sound.samples;
  const response = await fetch(`/music/${mood}.mp3`);
  // The iPhone app gives its own sound files no status: it reads as 0, and isn't a failure.
  if (!response.ok && response.status !== 0) throw new Error(String(response.status));
  const decoded = await new OfflineAudioContext(1, 1, HZ).decodeAudioData(await response.arrayBuffer());
  sound = { mood, samples: decoded.getChannelData(0) };
  return sound.samples;
}

function put(url: string, loop: boolean, at = 0) {
  const a = element(), old = on?.url;
  a.loop = loop;
  a.src = url;
  if (at) a.currentTime = at;
  if (old && old !== url) URL.revokeObjectURL(old);
}

/** Get what is wanted ready, and play it if it is still wanted by then. */
async function bring() {
  if (loading) return;
  loading = true;
  try {
    while (want?.go && (on?.mood !== want.mood || on.loud !== want.loud)) {
      const { mood, loud } = want;
      const samples = await samplesOf(mood);
      if (want?.mood !== mood || want.loud !== loud) continue;
      const a = element(), same = on?.mood === mood;
      if (on && !same && turns && !a.paused) await new Promise<void>((done) => fade(0, CHANGE, done));
      const at = same ? a.currentTime : 0;
      const url = URL.createObjectURL(wav(samples, HZ, LOUDNESS.find((l) => l.key === loud)!.gain));
      put(url, true, at);
      on = { mood, loud, url };
    }
    if (want?.go && on) start();
  } catch { /* no signal, or no such sound: the voice reads alone */ } finally { loading = false; }
}

function start() {
  const a = element();
  if (turns && a.paused) a.volume = 0;
  void a.play().then(() => { if (want?.go) fade(1, IN); else a.pause(); }).catch(() => {});
}

/** What should be heard now: a mood playing or resting, or nothing. */
export function music(next: { mood: Mood; loud: Loudness; go: boolean } | null) {
  const before = want;
  want = next;
  if (next?.go) {
    if (on?.mood === next.mood && on.loud === next.loud && !loading) { if (!before?.go || element().paused) start(); }
    else void bring();
    return;
  }
  if (!audio) return;
  const a = audio;
  if (!on) { a.pause(); return; } // only the silence was playing
  if (next) { fade(0, PAUSE, () => a.pause()); return; }
  if (!before) return;
  const finish = () => { if (!want) { a.pause(); a.currentTime = 0; } };
  if (turns || a.paused || !sound) { fade(0, END, finish); return; }
  const from = Math.floor(a.currentTime * HZ);
  const tail = sound.samples.slice(from, from + END * HZ).map((x, i) => x * (1 - i / (END * HZ)) ** 2);
  const url = URL.createObjectURL(wav(tail, HZ, LOUDNESS.find((l) => l.key === on!.loud)!.gain));
  put(url, false);
  on = null; // the next prayer begins its music afresh
  void a.play().catch(() => {});
}

/** The phone may have stopped the music by itself while the app was out of sight. */
export function wakeMusic() {
  if (want?.go && on && audio?.paused) start();
}
