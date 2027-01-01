// Thin wrapper around the Web Speech API (SpeechSynthesis).
//
// Free, offline, no API keys. Everything degrades gracefully to a no-op when the
// browser lacks support, so callers never need to feature-detect themselves.

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

/** Pick a calm English voice, preferring higher-quality / non-default ones. */
export function pickVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const en = voices.filter((v) => v.lang.startsWith("en"));
  const pool = en.length ? en : voices;
  // Prefer named "natural"/"google"/"daniel" style voices when present.
  const preferred = pool.find((v) => /natural|google|daniel|serena|samantha/i.test(v.name));
  return preferred ?? pool[0];
}

/**
 * Ensure the voice list is loaded. In some browsers `getVoices()` is empty until
 * the async `voiceschanged` event fires; this resolves once voices are ready.
 */
export function ensureVoices(): Promise<void> {
  return new Promise((resolve) => {
    if (!isSpeechSupported()) return resolve();
    if (window.speechSynthesis.getVoices().length) return resolve();
    const handler = () => {
      window.speechSynthesis.removeEventListener("voiceschanged", handler);
      resolve();
    };
    window.speechSynthesis.addEventListener("voiceschanged", handler);
    // Safety timeout — never hang if the event doesn't fire.
    setTimeout(resolve, 1000);
  });
}

export interface SpeakOptions {
  rate?: number;
  pitch?: number;
  onEnd?: () => void;
  onError?: () => void;
  /** Fires when the utterance actually begins (used to clear the loader). */
  onStart?: () => void;
  /** Fires as each word is spoken, with the character offset into `text`. */
  onBoundary?: (charIndex: number) => void;
}

// Some browsers fall silent partway through a long utterance and never say so, so a
// passage is spoken a sentence or two at a time.
const PIECE = 240;

/** `text` in pieces that end where a sentence or a line does, with where each starts. */
export function pieces(text: string): { text: string; at: number }[] {
  const out: { text: string; at: number }[] = [];
  for (const { 0: part, index } of text.matchAll(/[^.!?;:\n]+[.!?;:\n]*["”’')\]]*\s*|[.!?;:\n]+\s*/g)) {
    const last = out.at(-1);
    if (last && (last.text.length + part.length <= PIECE || !/\w/.test(part))) last.text += part;
    else out.push({ text: part, at: index });
  }
  return out;
}

let talk = 0; // goes up with each new passage, and when speech is stopped
let saying: SpeechSynthesisUtterance | null = null; // held, or some browsers lose its events
let allowed = false;

/**
 * Phones only let a page speak once it has done so straight from a press. Call this
 * from the press that starts a prayer, so the device's voice can step in later on.
 */
export function allowSpeech(): void {
  if (allowed || !isSpeechSupported()) return;
  allowed = true;
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(""));
  window.speechSynthesis.cancel();
}

/** Speak a passage. Returns false if speech is unavailable. */
export function speak(text: string, opts: SpeakOptions = {}): boolean {
  if (!isSpeechSupported() || !text.trim()) return false;
  const synth = window.speechSynthesis;
  const mine = ++talk;
  synth.cancel(); // clear anything queued/stuck
  const voice = pickVoice();
  const parts = pieces(text);
  const say = (n: number) => {
    // `cancel()` does NOT clear the paused flag: once pause() has been called, a
    // paused synth silently swallows every new utterance — it queues but never
    // starts, so `onstart` never fires and the caller waits forever. Un-pause
    // before speaking, and again after, since Chrome can re-enter paused when a
    // fresh utterance is queued.
    if (synth.paused) synth.resume();
    const u = new SpeechSynthesisUtterance(parts[n].text);
    saying = u;
    if (voice) u.voice = voice;
    u.rate = opts.rate ?? 0.92; // slightly slower — reverent pacing
    u.pitch = opts.pitch ?? 1;
    u.lang = voice?.lang ?? "en-US";
    u.onstart = () => { if (mine === talk && n === 0) opts.onStart?.(); };
    u.onerror = () => { if (mine === talk) { talk++; opts.onError?.(); } };
    u.onend = () => {
      if (mine !== talk || saying !== u) return;
      if (n + 1 < parts.length) say(n + 1);
      else opts.onEnd?.();
    };
    u.onboundary = (e: SpeechSynthesisEvent) => {
      // Highlight on word boundaries (some engines also fire sentence ones).
      if (mine === talk && saying === u && (e.name === "word" || !e.name) && Number.isFinite(e.charIndex)) opts.onBoundary?.(parts[n].at + e.charIndex);
    };
    synth.speak(u);
    if (synth.paused) synth.resume();
  };
  say(0);
  return true;
}

/** True while something is being said, or is about to be. */
export function isSpeaking(): boolean {
  return isSpeechSupported() && (window.speechSynthesis.speaking || window.speechSynthesis.pending);
}

/** True when the synth is mid-utterance and merely paused (so it can be resumed). */
export function isSpeechPaused(): boolean {
  return isSpeechSupported() && window.speechSynthesis.paused;
}

export function stopSpeaking(): void {
  talk++;
  saying = null;
  if (!isSpeechSupported()) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.resume(); // left paused, it would swallow the next passage
}

export function pauseSpeaking(): void {
  if (isSpeechSupported()) window.speechSynthesis.pause();
}

export function resumeSpeaking(): void {
  if (isSpeechSupported()) window.speechSynthesis.resume();
}
