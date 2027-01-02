// Reads a list of passages aloud, from the first to the last.
//
// Once started it only stops when it is paused, or when nothing on the device can make
// a sound. What makes that hold on a phone:
//
//   - Clips are fetched ahead, and tried again when they fail (clips.ts).
//   - Those that are ready are joined and played as one sound, so there is no gap for
//     the phone to go to sleep in when its screen locks.
//   - While a clip is waited for, a silent sound keeps the phone's permission to play.
//   - Clips are all recorded at the normal pace, and the device plays them faster or
//     slower. One recording then does for every reading speed.
//   - A passage the voice can't read is read by the device's own voice, or passed over
//     with a word about it. It never ends the prayer.

import { allowMusic } from "./music";
import { silentSound } from "./silence";
import { ClipError, Clips, type Clip } from "./clips";
import { rest } from "./mp3";
import { asSpoken } from "./spoken";
import { allowSpeech, isSpeaking, isSpeechPaused, pauseSpeaking, resumeSpeaking, speak, stopSpeaking } from "./speech";
import { waveOf, type Wave } from "./waveform";
import { timings, type Timing } from "./wordTiming";
import { wordIndexAtChar, wordStarts } from "./words";

export interface Passage {
  id: string;
  /** Optional short label shown in the player ("Gospel", "Hail Mary 3"). */
  label?: string;
  text: string;
  /** Seconds of quiet after it, when it isn't the usual half second. */
  rest?: number;
  /** Passages of one reading share this: "next" and "before" go from one reading to another. */
  group?: string;
}

export type ReaderStatus = "idle" | "playing" | "paused";

export interface ReaderState {
  status: ReaderStatus;
  index: number;
  /** How far through the passage, 0 to 1. */
  frac: number;
  /** The word being said, or -1. */
  word: number;
  /** Waiting for sound. */
  loading: boolean;
  /** Something the listener should know, in plain words. */
  notice: string | null;
  /** The shape of the passage's sound, once it's drawn. */
  envelope: number[] | null;
}

export interface ReaderSetup {
  passages: Passage[];
  /** Where a passage's clip is, or null when there is no voice but the device's own. */
  clipUrl: ((text: string) => string) | null;
  /** The reading speed; 1 is normal. Clips are always recorded at 1. */
  rate: number;
  /** Seconds of sound to have ready. */
  ahead: number;
  loop: boolean;
}

export interface ReaderEvents {
  change: (state: ReaderState) => void;
  passage: (index: number) => void;
  /** The place reached: the passage and the seconds into it. `sure` when it must be kept now. */
  place: (index: number, seconds: number, sure: boolean) => void;
  finished: () => void;
}

/** Clips joined into one sound. */
interface Run { first: number; clips: Clip[]; starts: number[]; seconds: number; url: string }

/** A passage being read by the device's own voice. */
interface OwnVoice { since: number; pausedAt?: number; heard: boolean; quiet: number; starts: number[]; first: number; exact: boolean }

const TICK_MS = 250;
const REST = 0.5; // seconds between one passage and the next
const LONGEST_RUN = 30 * 60; // seconds
const PATIENCE_MS = 30_000; // for a clip, before the device's own voice reads the passage
const LAST_PATIENCE_MS = 45_000; // when the device's own voice won't read it either
const SLOW_MS = 6000; // before saying that it's slow
const STUCK_MS = 6000; // sound that should be moving and isn't
const SILENT_MS = 8000; // the device's own voice never began

const NOTICE = {
  slow: "Getting the next part ready…",
  limit: "Today’s new audio is used up, so this device’s own voice is reading the parts that aren’t ready.",
  own: "The voice can’t be reached, so this device’s own voice is reading for now.",
  halted: "The voice can’t be reached right now. Press play to go on from here.",
  tap: "The sound was stopped by this device. Press play to go on.",
  skipped: (label?: string) => `${label ? `“${label}”` : "One part"} couldn’t be read aloud, so this went on to the next. Its words are on the page.`,
};

const later = (ms: number) => new Promise<"late">((resolve) => setTimeout(() => resolve("late"), ms));

export class Reader {
  /** A page can hold several prayers, but only one is read at a time. */
  private static reading: Reader | null = null;

  state: ReaderState = { status: "idle", index: 0, frac: 0, word: -1, loading: false, notice: null, envelope: null };

  private audio = new Audio();
  private clips = new Clips();
  // Cache by clip identity. The same text can have different voices.
  private maps = new WeakMap<Clip, Timing>();
  private waves = new WeakMap<Clip, Promise<Wave | null>>();
  private frame: number | undefined;
  private lastPaint = 0;
  /** Goes up with every new start, so that what an earlier one left running is ignored. */
  private turn = 0;
  private run: Run | null = null;
  private own: OwnVoice | null = null;
  /** Seconds into the passage to begin at, kept while its clip is on the way. */
  private offset = 0;
  /** The phone stopped the sound by itself while the app was out of sight. */
  private interrupted = false;
  /** Joined sound didn't play right on this device: one passage at a time from now on. */
  private alone = false;
  private shortAt = -1;
  /** The last passage whose clip wouldn't play. */
  private failedAt = -1;
  /** Passages passed over since something was last heard. */
  private missed = 0;
  private passedOver: string | null = null;
  private moved = { at: 0, to: -1, nudged: false };
  private ticking: ReturnType<typeof setInterval> | undefined;
  private slow: ReturnType<typeof setTimeout> | undefined;

  constructor(private setup: ReaderSetup, private events: ReaderEvents) {
    const a = this.audio;
    a.preload = "auto";
    a.preservesPitch = true; // a faster reading mustn't sound higher
    // A rapid tap can replace the audio source before its last event is delivered.
    a.addEventListener("ended", () => { if (a.ended) this.runEnded(); });
    a.addEventListener("error", () => { if (a.error && this.run && this.state.status === "playing") this.runFailed(); });
    a.addEventListener("timeupdate", () => this.follow());
    a.addEventListener("pause", () => this.stoppedByDevice());
    a.addEventListener("playing", () => this.startedByDevice());
  }

  // ── What a listener does ──────────────────────────────────────────────────

  /** Start at a passage. Call it straight from the press: phones only allow sound from there. */
  play(index: number, seconds = 0) {
    if (!this.setup.passages[index]) return;
    this.afresh();
    this.begin(index, seconds);
  }

  playWord(index: number, word: number) {
    const passage = this.setup.passages[index];
    if (!passage || !Number.isInteger(word) || word < 0 || word >= wordStarts(passage.text).length) return;
    this.afresh();
    this.begin(index, 0, word);
  }

  pause() {
    if (this.state.status !== "playing") return;
    const waiting = this.state.loading;
    this.keepPlace(true);
    this.set({ status: "paused", loading: false });
    this.interrupted = false;
    if (waiting) this.turn++; // what was on the way starts again on resume
    this.unwatch();
    this.audio.pause();
    if (this.own) {
      this.own.pausedAt = Date.now();
      pauseSpeaking();
    }
  }

  resume() {
    if (this.state.status !== "paused") return;
    this.afresh();
    this.interrupted = false;
    if (this.run) {
      this.set({ status: "playing" });
      this.start(this.run, this.turn);
      return;
    }
    if (this.own?.heard) {
      if (this.own.pausedAt !== undefined) {
        this.own.since += Date.now() - this.own.pausedAt;
        this.own.pausedAt = undefined;
      }
      resumeSpeaking();
      if (!isSpeechPaused() && isSpeaking()) {
        this.own.quiet = 0;
        this.set({ status: "playing" });
        this.watch();
        return;
      }
    }
    // The listener may have paused while the selected clip was loading, or
    // the device may have discarded its paused utterance.
    this.begin(this.state.index, this.offset, this.state.word);
  }

  private afresh() {
    if (Reader.reading !== this) Reader.reading?.pause();
    Reader.reading = this;
    allowSpeech();
    allowMusic();
    this.missed = 0;
    this.failedAt = this.shortAt = -1;
    this.passedOver = null;
    this.set({ notice: null });
  }

  /** Back to silence, at a passage. */
  stop(index = this.state.index) {
    this.silence();
    this.offset = 0;
    this.set({ status: "idle", index: this.clamp(index), frac: 0, word: -1, loading: false, notice: null, envelope: null });
  }

  /** New passages, voice or speed. Whatever still holds goes on without a break. */
  change(setup: ReaderSetup) {
    const before = this.setup;
    this.setup = setup;
    const { status, index } = this.state;
    if (status === "idle") return;
    if (!setup.passages.length) { this.stop(0); return; }

    const sample = before.passages[0]?.text ?? "";
    const sameVoice = before.clipUrl?.(sample) === setup.clipUrl?.(sample);
    const same = (i: number) => before.passages[i]?.text === setup.passages[i]?.text;
    const upTo = this.run ? this.run.first + this.run.clips.length : index + 1;
    // At another speed the sound is joined again, from where it is, so that the rests keep their length.
    if (sameVoice && before.rate === setup.rate && Array.from({ length: upTo - index }, (_, k) => index + k).every(same)) { this.fetchAhead(); return; }

    const seconds = sameVoice && same(index) ? this.placeNow() : 0;
    // The initial voice probe can resolve after a listener taps a word.
    const word = same(index) ? this.state.word : -1;
    if (status === "playing") { this.begin(this.clamp(index), seconds, word); return; }
    this.silence();
    this.offset = seconds;
    this.set({ index: this.clamp(index), word, envelope: null });
  }

  /** The app is in sight again. */
  wake() {
    const { status } = this.state;
    if (this.interrupted && status === "paused") this.resume();
    else if (status === "playing" && this.audio.paused && !this.own) void this.audio.play().catch(() => {});
  }

  /** Seconds into the passage. */
  placeNow(): number {
    const run = this.run;
    return run ? Math.max(0, this.audio.currentTime - run.starts[this.state.index - run.first]) : this.offset;
  }

  /** 0 to 1 through the passage, as fresh as can be. */
  fracNow(): number {
    const run = this.run;
    if (!run) return this.state.frac;
    return Math.min(1, this.placeNow() / run.clips[this.state.index - run.first].seconds);
  }

  close() {
    if (Reader.reading === this) Reader.reading = null;
    this.silence();
    this.audio.removeAttribute("src");
  }

  // ── Getting a passage to sound ────────────────────────────────────────────

  private begin(index: number, seconds: number, targetWord = -1) {
    const passage = this.setup.passages[index];
    const turn = this.silence();
    this.offset = seconds;
    // Mark the tapped word immediately, including during a cold download.
    this.set({ status: "playing", index, loading: true, envelope: null, frac: 0, word: targetWord });
    this.events.passage(index);
    this.events.place(index, seconds, true);

    if (!this.setup.clipUrl) { this.useOwnVoice(index, turn); return; }
    const url = this.setup.clipUrl(passage.text);
    const ready = this.clips.ready(url);
    if (ready && (targetWord <= 0 || this.maps.has(ready))) { this.playReady(index, turn, ready); return; }

    // Nothing to play yet. Silence holds the phone's permission until there is.
    this.audio.loop = true;
    this.audio.src = silentSound();
    void this.audio.play().catch(() => {});
    this.slow = setTimeout(() => { if (turn === this.turn) this.set({ notice: NOTICE.slow }); }, SLOW_MS);
    const clip = this.clips.get(url);
    this.fetchAhead();
    Promise.race([clip, later(PATIENCE_MS)]).then(
      (got) => {
        if (turn !== this.turn) return;
        if (got === "late") this.useOwnVoice(index, turn, "unreachable");
        else this.playReady(index, turn, got);
      },
      (error) => { if (turn === this.turn) this.useOwnVoice(index, turn, (error as ClipError).why); },
    );
  }

  /** Always request the original passage. Seek within it locally, including after a retry. */
  private playReady(index: number, turn: number, clip: Clip) {
    if (turn !== this.turn) return;
    const target = this.state.word;
    if (target <= 0) { this.join(index, turn); return; }
    const text = this.setup.passages[index].text;
    const seek = () => {
      if (turn !== this.turn) return;
      const { starts } = this.map(clip, text);
      this.offset = Math.max(0, (starts[target] ?? 0) - 0.035);
      this.events.place(index, this.offset, true);
      this.join(index, turn);
    };
    if (this.maps.has(clip)) seek();
    else void Promise.race([this.analyze(clip, text), later(1300)]).then(seek);
  }

  /** Join the clips that are ready from here on, and play them as one sound. */
  private join(first: number, turn: number) {
    clearTimeout(this.slow);
    const { passages, clipUrl, rate } = this.setup;
    const clips: Clip[] = [], starts: number[] = [], sound: Uint8Array[] = [];
    let seconds = 0;
    for (let i = first; i < passages.length && seconds < LONGEST_RUN; i++) {
      const clip = this.clips.ready(clipUrl!(passages[i].text));
      if (!clip) break;
      const pause = rest(clip.bytes, (passages[i].rest ?? REST) * rate); // heard at the reading speed too
      starts.push(seconds);
      clips.push(clip);
      sound.push(clip.bytes, pause.bytes);
      seconds += clip.seconds + pause.seconds;
      if (this.alone) break;
    }
    const url = URL.createObjectURL(new Blob(sound as Uint8Array<ArrayBuffer>[], { type: "audio/mpeg" }));
    this.run = { first, clips, starts, seconds, url };
    this.audio.loop = false;
    this.audio.src = url;
    this.pace();
    if (this.offset > 0 && this.offset < clips[0].seconds) {
      const to = this.offset;
      this.audio.addEventListener("loadedmetadata", () => { if (this.run?.url === url) this.audio.currentTime = to; }, { once: true });
    }
    this.start(this.run, turn);
    this.fetchAhead();
    this.draw();
  }

  /** Play at the reading speed. A new sound takes the default one, but not on every phone. */
  private pace() {
    const { rate } = this.setup;
    if (this.audio.defaultPlaybackRate !== rate) this.audio.defaultPlaybackRate = rate;
    if (this.audio.playbackRate !== rate) this.audio.playbackRate = rate;
  }

  private start(run: Run, turn: number) {
    this.moved = { at: Date.now(), to: -1, nudged: false };
    this.watch();
    this.audio.play().catch((error: DOMException) => {
      if (turn !== this.turn || run !== this.run || this.state.status !== "playing") return;
      if (error.name === "NotAllowedError") this.halt(NOTICE.tap);
      else if (error.name !== "AbortError") this.runFailed();
    });
  }

  private fetchAhead() {
    const { passages, clipUrl, ahead, rate } = this.setup;
    if (!clipUrl) return;
    const urls: string[] = [];
    let seconds = 0;
    for (let i = this.state.index; i < passages.length && seconds < ahead * rate; i++) {
      const url = clipUrl(passages[i].text);
      seconds += this.clips.ready(url)?.seconds ?? passages[i].text.length / 15;
      urls.push(url);
    }
    this.clips.want(urls);
  }

  // ── While it plays ────────────────────────────────────────────────────────

  private follow() {
    const run = this.run;
    if (!run || this.state.status !== "playing") return;
    const at = this.audio.currentTime;
    if (at === this.moved.to) return;
    // The first report is where the sound begins, before any of it is heard.
    const heard = this.moved.to >= 0 && at > this.moved.to;
    this.moved = { at: Date.now(), to: at, nudged: false };
    if (!heard) return;
    this.missed = 0;

    let k = run.starts.length - 1;
    while (k > 0 && at < run.starts[k]) k--;
    if (run.first + k !== this.state.index) {
      this.set({ envelope: null, frac: 0, word: -1 });
      this.arrive(run.first + k);
      this.events.place(run.first + k, 0, true);
      this.fetchAhead();
      this.draw();
    }
    this.offset = at - run.starts[k];

    const { text } = this.setup.passages[this.state.index] ?? { text: "" };
    const frac = Math.min(1, this.offset / run.clips[k].seconds);
    const timing = this.map(run.clips[k], text);
    const word = this.offset >= timing.end ? -1 : wordIndexAtChar(timing.starts, this.offset);
    // Don't flash the preceding word during the 35 ms lead-in to a tapped word.
    if (this.state.loading && this.state.word >= 0 && this.offset < timing.starts[this.state.word]) return;
    // Paint immediately at a word boundary. Keep ordinary progress updates cheap.
    if (!this.state.loading && this.state.word === word && Date.now() - this.lastPaint < 200) return;
    this.lastPaint = Date.now();
    this.keepPlace(false);
    if (this.offset > 12) this.passedOver = null;
    this.set({ frac, word, loading: false, notice: this.passedOver });
  }

  private runEnded() {
    const run = this.run;
    if (!run || this.state.status !== "playing") return;
    const heard = Math.max(this.audio.currentTime, this.moved.to);
    if (heard >= run.seconds - 2 - 0.05 * run.clips.length) { this.goOn(run.first + run.clips.length); return; }

    // The device took the sound to be over before it was. Carry on from where it stopped,
    // one passage at a time; if the same passage stops short again, from the next one.
    let k = run.starts.length - 1;
    while (k > 0 && heard < run.starts[k]) k--;
    const index = run.first + k, into = heard - run.starts[k];
    this.alone = true;
    if (run.clips[k].seconds - into < 1.5 || this.shortAt === index) { this.goOn(index + 1); return; }
    this.shortAt = index;
    this.begin(index, into);
  }

  private runFailed() {
    const run = this.run!;
    const { index } = this.state;
    if (run.clips.length > 1) {
      this.alone = true;
      this.begin(index, this.offset, this.state.word);
    } else {
      this.failedAt = index;
      this.useOwnVoice(index, this.silence(), "broken");
    }
  }

  private goOn(index: number) {
    if (index < this.setup.passages.length) { this.begin(index, 0); return; }
    if (this.setup.loop) { this.begin(0, 0); return; }
    this.silence();
    this.offset = 0;
    this.set({ status: "idle", loading: false, notice: this.missed ? this.passedOver : null });
    this.events.finished();
  }

  // ── The device's own voice ────────────────────────────────────────────────

  private useOwnVoice(index: number, turn: number, why?: ClipError["why"]) {
    clearTimeout(this.slow);
    this.audio.pause();
    this.audio.loop = false;
    const text = asSpoken(this.setup.passages[index].text);
    // Device voices cannot seek. Speak the suffix, keeping boundary indices
    // relative to the original passage even when asSpoken changed a spelling.
    const starts = wordStarts(text);
    const first = Math.max(0, this.state.word);
    const startChar = starts[first] ?? 0;
    const own: OwnVoice = { since: Date.now(), heard: false, quiet: 0, starts, first, exact: false };
    this.own = own;
    this.set({ notice: !why ? null : why === "limit" ? NOTICE.limit : NOTICE.own });
    const mine = () => turn === this.turn && this.own === own;
    const began = () => {
      if (own.heard) return;
      own.heard = true;
      own.since = Date.now();
      this.missed = 0;
      this.set({ loading: false, word: first, frac: first / Math.max(1, starts.length) });
    };
    const refused = () => { if (mine()) void this.neitherVoice(index, turn, why); };
    this.watch();
    const speaking = speak(text.slice(startChar), {
      rate: this.setup.rate,
      onStart: () => { if (mine()) began(); },
      onEnd: () => {
        if (!mine()) return;
        const quiet = this.setup.passages[index].rest;
        if (!quiet) { this.goOn(index + 1); return; }
        void later(quiet * 1000).then(() => { if (mine() && this.state.status === "playing") this.goOn(index + 1); });
      },
      onError: refused,
      onBoundary: (char) => {
        if (!mine() || this.state.status !== "playing") return;
        began();
        own.exact = true;
        const word = wordIndexAtChar(own.starts, startChar + char);
        this.set({ word, frac: Math.min(1, (word + 1) / own.starts.length) });
      },
    });
    if (!speaking) refused();
  }

  /** The clip isn't there and the device's own voice won't read. Wait once more, then pass over it. */
  private async neitherVoice(index: number, turn: number, why?: ClipError["why"]) {
    this.own = null;
    this.unwatch();
    stopSpeaking();
    const passage = this.setup.passages[index];
    if (this.setup.clipUrl && (why === "unreachable" || why === "broken") && this.failedAt !== index) {
      this.set({ loading: true, notice: NOTICE.slow });
      this.audio.loop = true;
      this.audio.src = silentSound();
      void this.audio.play().catch(() => {});
      const url = this.setup.clipUrl(passage.text), end = Date.now() + LAST_PATIENCE_MS;
      do {
        const got = await Promise.race([this.clips.get(url).catch(() => null), later(end - Date.now())]);
        if (turn !== this.turn) return;
        if (got && got !== "late") { this.playReady(index, turn, got); return; }
        if (!got) await later(1000);
        if (turn !== this.turn) return;
        // A lost connection may come back. A voice that failed this often won't.
      } while (why === "unreachable" && Date.now() < end);
    }
    this.missed++;
    const last = index === this.setup.passages.length - 1;
    if (this.missed > 1 || (last && index === 0)) {
      // More than one in a row: something is wrong everywhere. Go back to the first of them.
      this.silence();
      this.offset = 0;
      this.arrive(Math.max(0, index - this.missed + 1));
      this.events.place(this.state.index, 0, true);
      this.halt(NOTICE.halted);
      return;
    }
    this.passedOver = NOTICE.skipped(passage.label);
    this.set({ notice: this.passedOver });
    this.goOn(index + 1);
  }

  // ── Watching ──────────────────────────────────────────────────────────────

  private watch() {
    this.ticking ??= setInterval(() => this.tick(), TICK_MS);
    // Media timeupdate can be 250 ms apart and skip short words. Sample
    // currentTime while visible, keeping the background watchdog separate.
    if (this.run && this.frame === undefined && typeof requestAnimationFrame === "function") {
      let last = -Infinity;
      const paint = (now: number) => {
        if (this.frame === undefined) return;
        this.frame = requestAnimationFrame(paint);
        if (now - last >= 30) { last = now; this.follow(); }
      };
      this.frame = requestAnimationFrame(paint);
    }
  }

  private unwatch() {
    if (this.frame !== undefined) cancelAnimationFrame(this.frame);
    this.frame = undefined;
    clearInterval(this.ticking);
    this.ticking = undefined;
    clearTimeout(this.slow);
  }

  private tick() {
    if (this.state.status !== "playing") return;
    if (this.own) { this.watchOwnVoice(this.own); return; }
    if (!this.run) return;
    this.follow();
    const still = Date.now() - this.moved.at;
    if (still < STUCK_MS) return;
    if (!this.moved.nudged) {
      this.moved = { ...this.moved, at: Date.now(), nudged: true };
      void this.audio.play().catch(() => {});
    } else {
      this.runFailed();
    }
  }

  private watchOwnVoice(own: OwnVoice) {
    const { index } = this.state;
    if (!own.heard) {
      if (Date.now() - own.since > SILENT_MS) void this.neitherVoice(index, this.turn, "broken");
      return;
    }
    // Some devices never say that they've finished.
    own.quiet = isSpeaking() || isSpeechPaused() ? 0 : own.quiet + 1;
    if (own.quiet > 8) { this.goOn(index + 1); return; }
    if (own.exact) return;
    // No word from the device on where it is: about 160 words a minute.
    const words = own.starts.length;
    const position = own.first + ((Date.now() - own.since) / 60_000) * 160 * this.setup.rate;
    this.set({ frac: Math.min(1, position / Math.max(1, words)), word: Math.min(words - 1, Math.floor(position)) });
  }

  /** The device stopped the sound itself: a call, another app, headphones pulled out. */
  private stoppedByDevice() {
    const a = this.audio;
    if (!this.run || this.state.status !== "playing" || !a.paused || a.ended) return;
    this.keepPlace(true);
    this.unwatch();
    this.interrupted = document.hidden;
    this.set({ status: "paused", loading: false });
  }

  private startedByDevice() {
    if (this.run) this.pace();
    if (!this.run || this.state.status !== "paused" || this.audio.paused) return;
    this.interrupted = false;
    this.moved = { at: Date.now(), to: -1, nudged: false };
    this.watch();
    this.set({ status: "playing" });
  }

  // ── Small things ──────────────────────────────────────────────────────────

  /** Stop all sound and forget what was on the way. */
  private silence(): number {
    this.unwatch();
    const url = this.run?.url;
    this.run = null;
    this.interrupted = false;
    this.audio.pause();
    this.audio.loop = false;
    if (url) URL.revokeObjectURL(url);
    if (this.own) stopSpeaking();
    this.own = null;
    return ++this.turn;
  }

  private halt(notice: string) {
    this.unwatch();
    this.set({ status: "paused", loading: false, notice });
  }

  private arrive(index: number) {
    this.set({ index });
    this.events.passage(index);
  }

  private keepPlace(sure: boolean) {
    this.events.place(this.state.index, this.placeNow(), sure);
  }

  private clamp(index: number): number {
    return Math.max(0, Math.min(this.setup.passages.length - 1, index));
  }

  private map(clip: Clip, text: string) {
    let map = this.maps.get(clip);
    if (!map) {
      map = timings(asSpoken(text), clip.seconds);
      this.maps.set(clip, map);
    }
    return map;
  }

  private analyze(clip: Clip, text: string) {
    let job = this.waves.get(clip);
    if (!job) {
      job = waveOf(clip).then(wave => {
        this.maps.set(clip, timings(asSpoken(text), clip.seconds, wave?.bounds));
        return wave;
      });
      this.waves.set(clip, job);
    }
    return job;
  }

  /** Start playback without waiting for the waveform. */
  private draw() {
    const run = this.run, { index } = this.state;
    const text = this.setup.passages[index]?.text;
    if (!run || text === undefined) return;
    const show = (wave: Wave | null) => {
      if (this.run === run && this.state.index === index) this.set({ envelope: wave?.points ?? null });
    };
    void this.analyze(run.clips[index - run.first], text).then(show);
  }

  private set(change: Partial<ReaderState>) {
    this.state = { ...this.state, ...change };
    this.events.change(this.state);
  }
}
