// How the voice is drawn while it reads (components/player/VoiceWave.tsx). The reader
// chooses one in Settings, under The Voice; it is kept on this phone.

import { useSyncExternalStore } from "react";

export const WAVE_STYLES = [
  { key: "recorder", name: "Recorder", words: "The voice rises at a red line and what was said slides away, as on a recorder." },
  { key: "pen", name: "Pen line", words: "One line of ink, drawn by a red pen point that moves with the voice." },
  { key: "meter", name: "Meter", words: "A row of strokes that rises and falls with the voice. Nothing slides." },
  { key: "classic", name: "Classic", words: "The whole passage slides past a red line, the words to come already drawn." },
] as const;
export type WaveStyle = typeof WAVE_STYLES[number]["key"];

const KEY = "pw-wave-style";
const CHANGED = "pw-wave-style-change";
const DEFAULT: WaveStyle = "recorder";

function read(): WaveStyle {
  try {
    const kept = localStorage.getItem(KEY);
    return WAVE_STYLES.some((s) => s.key === kept) ? (kept as WaveStyle) : DEFAULT;
  } catch { return DEFAULT; }
}

export function setWaveStyle(style: WaveStyle) {
  try { localStorage.setItem(KEY, style); } catch { /* it holds for this visit */ }
  window.dispatchEvent(new Event(CHANGED));
}

function watch(changed: () => void) {
  window.addEventListener(CHANGED, changed);
  window.addEventListener("storage", changed);
  return () => { window.removeEventListener(CHANGED, changed); window.removeEventListener("storage", changed); };
}

/** The wave the reader chose. */
export function useWaveStyle(): WaveStyle {
  return useSyncExternalStore(watch, read, () => DEFAULT);
}

/** A wave shaped by the words themselves: a swell to each syllable, a gap between words, a rest
 *  at each stop. It stands in when the sound can't be measured (a very long recording, or the
 *  phone's own voice), so the wave the reader chose is drawn all the same. */
export function waveOfWords(text: string): number[] {
  const points: number[] = [];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const word of text.match(/\S+/g) ?? []) {
    const letters = word.replace(/[^\p{L}\p{N}]/gu, "").length, stress = 0.5 + rnd() * 0.5;
    for (let s = Math.max(1, Math.round(letters / 3)); s > 0; s--) {
      const len = 4 + Math.floor(rnd() * 3), loud = stress * (0.55 + rnd() * 0.45);
      for (let k = 0; k < len; k++) points.push(Math.max(0.03, loud * Math.sin(Math.PI * Math.pow((k + 0.5) / len, 0.7))));
    }
    const gap = /[.?!]["”’)]*$/.test(word) ? 12 : /[,;:]["”’)]*$/.test(word) ? 6 : 1;
    for (let k = 0; k < gap; k++) points.push(0.03);
  }
  return points.length ? points : [0.03];
}

/** A stand-in for a measured recording, shaped like speech, for the sample in Settings:
 *  syllables, short gaps between words, longer pauses between phrases. Always the same. */
export function sampleWave(seconds = 24): number[] {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const n = seconds * 30, points: number[] = new Array(n).fill(0.03);
  let i = 6;
  while (i < n - 30) {
    const words = 4 + Math.floor(rnd() * 6), stress = 0.55 + rnd() * 0.45;
    for (let w = 0; w < words && i < n - 30; w++) {
      const syllables = 1 + Math.floor(rnd() * 3);
      for (let s = 0; s < syllables; s++) {
        const len = 4 + Math.floor(rnd() * 5), loud = stress * (0.45 + rnd() * 0.55) * (1 - w / (words * 3));
        for (let k = 0; k < len && i < n; k++, i++) {
          points[i] = Math.max(0.03, Math.min(1, loud * Math.sin(Math.PI * Math.pow(k / len, 0.6)) * (0.8 + rnd() * 0.35)));
        }
        if (rnd() < 0.3) i++;
      }
      i += 1 + Math.floor(rnd() * 3);
    }
    i += 12 + Math.floor(rnd() * 18);
  }
  return points;
}
