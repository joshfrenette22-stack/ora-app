"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Ic, Plate } from "./Missal";
import { placeOf } from "@/lib/bibleBooks";
import { useVoice } from "./VoiceProvider";
import { useNowPlaying, useNowPlayingLive } from "./NowPlayingProvider";
import { VoiceWave } from "./player/VoiceWave";
import { MusicSheet } from "./player/Music";
import { moodOfPrayer, type Mood } from "@/lib/moods";
import { musicName, useMusicSetting } from "@/lib/music";
import { followBlock, followWord, resumeFollowing, watchForScrolling } from "./player/follow";
import "./player/player.css";
import type { IllustrationKey } from "@/lib/illustrations";
import { TIER_NAME, VOICE_TIERS, VOICES, voiceName } from "@/lib/voices";
import { COVER_SIZE, coverOf, coverSrc } from "@/lib/covers";
import { countWords } from "@/lib/words";
import { logPrayer } from "@/lib/prayers";
import { addJourneySeconds } from "@/lib/journey";
import { SPEEDS } from "@/lib/narration";
import { Reader, type Passage, type ReaderSetup, type ReaderState, type ReaderStatus } from "@/lib/reader";
import { ensureVoices, isSpeechSupported } from "@/lib/speech";
import { asSpoken } from "@/lib/spoken";

export type NarrationSegment = Passage;

/** Cloud-TTS audio URL for a segment. The text + voice form the cache key, so
 *  identical passages (every "Hail Mary") are synthesised once per voice and
 *  then served from cache. Always the normal pace: the reader sets the speed, so
 *  one recording does for all of them. */
function ttsUrl(text: string, voice?: string): string {
  const params = new URLSearchParams({ text, rate: "1" });
  if (voice) params.set("voice", voice);
  // Browsers keep a clip for good. A new address drops the one that said it wrong.
  if (asSpoken(text) !== text) params.set("said", "2");
  return `/api/tts?${params.toString()}`;
}

// Seconds of sound to have ready. New audio in the dearer voices isn't made far ahead,
// since the listener may stop before it's heard.
const AHEAD = 15 * 60;
const AHEAD_DEAR = 3 * 60;

export interface UseNarrationOptions {
  segments: NarrationSegment[];
  rate?: number;
  loop?: boolean;
  onSegmentChange?: (index: number) => void;
  onComplete?: () => void;
  /** If set, the current position is remembered under this key so playback
   *  resumes where it left off after the app is closed. */
  storageKey?: string;
}

export interface Narration {
  supported: boolean;
  status: ReaderStatus;
  index: number;
  count: number;
  /** Overall playback position 0–1 across all segments (for the waveform). */
  progress: number;
  /** Estimated total length of the whole narration, in seconds. */
  duration: number;
  /** Estimated elapsed time, in seconds (0 → duration as it plays). */
  elapsed: number;
  /** True while sound is waited for. */
  loading: boolean;
  /** Something the listener should know, in plain words, or null. */
  notice: string | null;
  /** Live animated level 0–1 (device voice, which has no analysable stream). */
  getLevel: () => number;
  /** Decoded fine amplitude envelope of the current cloud segment, or null. */
  envelope: number[] | null;
  /** Live within-segment playback fraction (0–1) for the real-time scope. */
  getPlayFrac: () => number;
  /** Index of the word being spoken within the current segment (−1 if none). */
  wordIndex: number;
  current: NarrationSegment | undefined;
  play: (from?: number) => void;
  pause: () => void;
  resume: () => void;
  toggle: () => void;
  next: () => void;
  prev: () => void;
  seek: (i: number) => void;
  stop: () => void;
  /** Cancel any speech and jump to an index without speaking (idle). */
  reset: (i?: number) => void;
  /** Everything that is read, in order (for the full player's page). */
  segments?: NarrationSegment[];
  /** True when there is no voice but the phone's own. */
  phoneVoice?: boolean;
  /** Read from a word of a segment: what a tap on a word does. */
  playFromWord?: (i: number, word: number) => void;
}

const SILENT: ReaderState = { status: "idle", index: 0, frac: 0, word: -1, loading: false, notice: null, envelope: null };

/** Bind each block to its own passage, even when another one is playing. */
export function wordHandler(narration: Narration, segment: string | number) {
  const { playFromWord, segments, supported } = narration;
  if (!supported || !playFromWord || !segments) return;
  const index = typeof segment === "number" ? segment : segments.findIndex((s) => s.id === segment);
  if (!segments[index]) return;
  return (word: number) => playFromWord(index, word);
}

/**
 * Plays a linear list of segments aloud, from the first to the last. The playing
 * itself is lib/reader.ts; this ties it to the page, remembers the listener's place
 * and counts the time prayed.
 */
export function useNarration({
  segments,
  rate: rateOption,
  loop = false,
  onSegmentChange,
  onComplete,
  storageKey,
}: UseNarrationOptions): Narration {
  // Optimistic: render controls on the server and at hydration (matching markup),
  // then downgrade after mount only if there turns out to be no voice at all.
  const [supported, setSupported] = useState(true);
  const [state, setState] = useState<ReaderState>(SILENT);
  // Taken as there until the server says it isn't: a slow answer must not hold up a
  // press of play, or send the listener to the device's own voice.
  const [cloud, setCloud] = useState(true);
  const { voice, speed } = useVoice();
  // The chosen reading speed wins; a page may still pass an explicit rate.
  const rate = rateOption ?? speed;

  const setup = useMemo<ReaderSetup>(() => ({
    passages: segments,
    clipUrl: cloud ? (text) => ttsUrl(text, voice) : null,
    rate,
    ahead: VOICES.find((v) => v.id === voice)?.free ? AHEAD : AHEAD_DEAR,
    loop,
  }), [segments, cloud, rate, voice, loop]);

  const readerRef = useRef<Reader | null>(null);
  const setupRef = useRef(setup);
  const changeRef = useRef(onSegmentChange);
  const completeRef = useRef(onComplete);
  const storageKeyRef = useRef(storageKey);
  // Keep mutable refs in sync via effects (writing refs during render is disallowed).
  useEffect(() => { changeRef.current = onSegmentChange; }, [onSegmentChange]);
  useEffect(() => { completeRef.current = onComplete; }, [onComplete]);
  useEffect(() => { storageKeyRef.current = storageKey; }, [storageKey]);

  // ── Prayer-time tracking ──────────────────────────────────────────────────
  // Wall-clock time the current playing stretch began (0 when not timing). We
  // log the listened seconds to the community stats whenever playback stops,
  // pauses, or the app is backgrounded/closed — so prayer time is recorded even
  // when a prayer isn't played all the way to the end.
  const playStartTsRef = useRef(0);
  const prayerCountedRef = useRef(false); // counted one prayer for this sitting?
  const flushListened = useCallback(() => {
    const start = playStartTsRef.current;
    playStartTsRef.current = 0;
    if (!start) return;
    const secs = Math.round((Date.now() - start) / 1000);
    if (secs < 5) return; // ignore trivial blips
    const counted = prayerCountedRef.current;
    prayerCountedRef.current = true; // count the prayer once per sitting; minutes always
    addJourneySeconds(secs); // personal ledger (streak card on Today)
    void logPrayer({ prayer_type: "prayer", segments_count: counted ? 0 : 1, duration_seconds: secs }).catch(() => {});
  }, []);

  // ── Remembering her place ─────────────────────────────────────────────────
  // The position is written only in response to real playback events (starting a
  // segment, pausing, backgrounding, leaving). It is deliberately NOT written
  // from an effect on `index`: that fired on mount with the initial index of 0
  // and overwrote the stored position before the restore below could read it,
  // which is why returning to the app always started from the beginning.
  //
  // Segment index alone is too coarse for a long reading, so the offset within
  // the segment is stored too. Only recorded voices have a media clock.
  const keptRef = useRef<{ i: number; t: number } | null>(null); // where the next play picks up
  const lastSaveRef = useRef(0); // throttle for the during-playback save
  const finishedRef = useRef(false); // last run reached the end → next play starts over

  const savePosition = useCallback((i: number, seconds: number) => {
    const key = storageKeyRef.current;
    if (!key) return;
    lastSaveRef.current = Date.now();
    try {
      localStorage.setItem(`pw-pos:${key}`, JSON.stringify({ i, t: Math.max(0, Math.round(seconds * 10) / 10) }));
    } catch { /* ignore */ }
  }, []);

  const clearPosition = useCallback(() => {
    const key = storageKeyRef.current;
    if (!key) return;
    try { localStorage.removeItem(`pw-pos:${key}`); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    let status: ReaderStatus = "idle";
    const reader = new Reader(setupRef.current, {
      change: (next) => {
        if (next.status !== status) {
          status = next.status;
          if (status === "playing") playStartTsRef.current = Date.now();
          else flushListened();
        }
        setState(next);
      },
      passage: (i) => changeRef.current?.(i),
      // Kept fresh while she listens too, so a crash or a force-quit — neither of
      // which fires pagehide — still resumes near the right spot.
      place: (i, seconds, sure) => { if (sure || Date.now() - lastSaveRef.current > 5000) savePosition(i, seconds); },
      finished: () => {
        // The index stays put so the page doesn't jump; `finishedRef` tells the next
        // play to start over rather than replay the closing segment.
        finishedRef.current = true;
        clearPosition();
        completeRef.current?.();
      },
    });
    readerRef.current = reader;
    ensureVoices();
    let alive = true;
    fetch("/api/tts?probe=1")
      .then((r) => {
        if (!alive || r.status !== 503) return;
        setCloud(false); // no voice is set up: the device's own reads
        setSupported(isSpeechSupported());
      })
      .catch(() => {});

    // Leaving the app is the moment her place matters most, so record it
    // alongside the listened time whenever the page is hidden or torn down.
    const persist = () => {
      if (status === "idle") return;
      flushListened();
      if (status === "playing") playStartTsRef.current = Date.now(); // it may well play on
      savePosition(reader.state.index, reader.placeNow());
    };
    const onVis = () => { if (document.hidden) persist(); else reader.wake(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", persist);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pagehide", persist);
      persist();
      reader.close();
      readerRef.current = null;
    };
  }, [flushListened, savePosition, clearPosition]);

  // Other words, another voice or speed: the reader carries on with them.
  useEffect(() => {
    setupRef.current = setup;
    readerRef.current?.change(setup);
  }, [setup]);

  // Restore the saved position. Re-attempts while the segment list is still
  // filling in — pages that fetch their content (the readings) mount with a
  // short placeholder list, and a position past its end would otherwise be
  // discarded before the real segments arrive.
  const restoredRef = useRef(false);
  const segmentCount = segments.length;
  useEffect(() => {
    if (restoredRef.current || !storageKeyRef.current || segmentCount === 0) return;
    let saved: { i: number; t: number } | null = null;
    try {
      const raw = localStorage.getItem(`pw-pos:${storageKeyRef.current}`);
      if (raw) {
        // `{i,t}` today; a bare index is what older builds wrote.
        const parsed: unknown = raw.startsWith("{") ? JSON.parse(raw) : { i: parseInt(raw, 10), t: 0 };
        const p = parsed as { i?: unknown; t?: unknown };
        if (typeof p.i === "number" && Number.isFinite(p.i)) {
          saved = { i: p.i, t: typeof p.t === "number" && Number.isFinite(p.t) ? p.t : 0 };
        }
      }
    } catch { /* ignore */ }
    if (!saved || saved.i <= 0) { restoredRef.current = true; return; }
    if (saved.i >= segmentCount) return; // wait for the full list before giving up
    restoredRef.current = true;
    if (readerRef.current?.state.status !== "idle") return; // already started
    keptRef.current = saved;
    readerRef.current.stop(saved.i);
    changeRef.current?.(saved.i);
  }, [segmentCount]);

  const play = useCallback((from?: number) => {
    const reader = readerRef.current;
    if (!reader) return;
    prayerCountedRef.current = false; // a fresh sitting
    // A finished narration starts over; otherwise pick up at the current segment
    // (which may have just been restored from a previous visit).
    const start = from ?? (finishedRef.current ? 0 : reader.state.index);
    const kept = keptRef.current;
    finishedRef.current = false;
    keptRef.current = null;
    reader.play(start, kept?.i === start ? kept.t : 0);
  }, []);

  // Use the same clip clock as the moving word, including on a cold tap.
  const playFromWord = useCallback((i: number, word: number) => {
    const reader = readerRef.current;
    if (!reader || !setupRef.current.passages[i]) return;
    // A seek within the current sitting must not count as another prayer.
    if (reader.state.status === "idle") prayerCountedRef.current = false;
    finishedRef.current = false;
    keptRef.current = null;
    resumeFollowing();
    reader.playWord(i, word);
  }, []);

  const pause = useCallback(() => readerRef.current?.pause(), []);
  const resume = useCallback(() => readerRef.current?.resume(), []);

  const reset = useCallback((i = 0) => {
    const reader = readerRef.current;
    if (!reader) return;
    reader.stop(i);
    prayerCountedRef.current = false;
    finishedRef.current = false;
    keptRef.current = null;
    changeRef.current?.(reader.state.index);
  }, []);

  const stop = useCallback(() => {
    const reader = readerRef.current;
    if (!reader) return;
    reader.stop();
    prayerCountedRef.current = false;
    finishedRef.current = false;
    keptRef.current = null;
    clearPosition(); // stopping is deliberate — start fresh next time
  }, [clearPosition]);

  const toggle = useCallback(() => {
    const status = readerRef.current?.state.status;
    if (status === "playing") pause();
    else if (status === "paused") resume();
    else play();
  }, [pause, resume, play]);

  const seek = useCallback((i: number) => {
    const reader = readerRef.current;
    if (!reader) return;
    const clamped = Math.max(0, Math.min(setupRef.current.passages.length - 1, i));
    if (reader.state.status !== "idle") { reader.play(clamped); return; }
    reset(clamped);
    savePosition(clamped, 0); // a deliberate move — remember it
  }, [reset, savePosition]);

  // A reading in several passages is passed over whole.
  const next = useCallback(() => {
    const { passages } = setupRef.current, at = readerRef.current?.state.index ?? 0, group = passages[at]?.group;
    if (!group) { seek(at + 1); return; }
    const to = passages.findIndex((p, i) => i > at && p.group !== group);
    if (to > 0) seek(to);
  }, [seek]);
  const prev = useCallback(() => {
    const { passages } = setupRef.current, at = readerRef.current?.state.index ?? 0;
    const first = (i: number) => { while (i > 0 && passages[i].group && passages[i - 1].group === passages[i].group) i--; return i; };
    const head = passages[at] ? first(at) : 0;
    seek(at > head || head === 0 ? head : first(head - 1));
  }, [seek]);

  // Animated level (0–1) for the device/Siri voice, which gives no audio stream
  // to analyse. The cloud voice instead renders its decoded waveform.
  const getLevel = useCallback(() => {
    if (readerRef.current?.state.status !== "playing") return 0;
    const t = performance.now() / 1000;
    const v = 0.45 + 0.3 * Math.sin(t * 8.5) + 0.22 * Math.sin(t * 5.1) + 0.16 * Math.sin(t * 13.3);
    return Math.max(0.12, Math.min(1, v));
  }, []);

  // Within-segment playback fraction (0–1) for the real-time scope, read live.
  const getPlayFrac = useCallback(() => readerRef.current?.fracNow() ?? 0, []);

  const { status, index, frac } = state;
  const count = segments.length;
  const progress = count > 0 ? Math.min(1, (index + frac) / count) : 0;

  // Estimated total length from word count at the current speaking rate
  // (~160 wpm × rate). Used for the player's running timestamp.
  const totalWords = useMemo(
    () => segments.reduce((n, s) => n + countWords(s.text), 0),
    [segments],
  );
  const wordsPerSec = (160 * (rate || 1)) / 60;
  const duration = totalWords > 0 && wordsPerSec > 0 ? totalWords / wordsPerSec : 0;
  const elapsed = duration * progress;

  return {
    supported,
    status,
    index,
    count,
    progress,
    duration,
    elapsed,
    loading: state.loading,
    notice: state.notice,
    getLevel,
    envelope: state.envelope,
    getPlayFrac,
    wordIndex: state.word,
    current: segments[index],
    play,
    pause,
    resume,
    toggle,
    next,
    prev,
    seek,
    stop,
    reset,
    segments,
    phoneVoice: !cloud,
    playFromWord,
  };
}


// ── Small parts ───────────────────────────────────────────────────────────────

/** Icons the player needs that the shared set (Missal.tsx `Ic`) doesn't have. */
const OWN_ICONS = {
  prev: <path d="M18 6l-8 6 8 6zM6.5 6v12" />,
  next: <path d="M6 6l8 6-8 6zM17.5 6v12" />,
  nosignal: <path d="M3 3l18 18M5 12.5a10 10 0 013-2M19 12.5a10 10 0 00-5.5-3M8.5 16a5 5 0 017 0M12 19.5h.01" />,
};
function PIc({ name, size = 22 }: { name: keyof typeof OWN_ICONS; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      {OWN_ICONS[name]}
    </svg>
  );
}

/** The reading speed and the button that steps through the speeds. */
/** The engraving of the book being read, at the size a car shows it; nothing for other prayers. */
function BookPicture({ title, label }: { title: string; label?: string }) {
  const book = title === "The Bible" && label ? placeOf(label)?.book : undefined;
  return book ? <Plate name={book.plate} width={54} height={54} alt="" className="pw-book-plate" /> : null;
}

function useSpeedStep() {
  const { speed, setSpeed } = useVoice();
  const step = () => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length] ?? 1);
  return { speed, step, label: `${speed}×`, spoken: `Reading speed, now ${speed} times` };
}

/** Who is reading, for "read by …". */
function useReaderName(narration: Narration | null): string {
  const { voice } = useVoice();
  // The phone's own voice also steps in when the chosen one can't read; the reader says so.
  const stoodIn = !!narration?.notice && /used up|own voice is reading/.test(narration.notice);
  return narration?.phoneVoice || stoodIn ? "your phone’s voice" : voiceName(voice);
}

/** Seconds → m:ss (clamped at 0). */
function fmtTime(sec: number): string {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

// ── When the voice can't read (design/boards/Trouble.html) ────────────────────

type Trouble = { text: string; kind: "aside" | "box" | "signal" };

/**
 * The reader (lib/reader.ts) says what happened in its own words. Where the board has
 * the wording for it, the board's is shown instead.
 */
function troubleOf(notice: string, reader: string): Trouble {
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  const NO_SIGNAL: Trouble = { text: "This passage isn’t saved on your phone yet. It needs a signal to be read aloud.", kind: "signal" };
  if (notice.startsWith("Getting the next part ready")) return offline ? NO_SIGNAL : { text: notice, kind: "aside" };
  if (notice.includes("used up")) {
    return { text: "Today’s reading aloud is used up. The voice returns tomorrow; your phone’s own voice can read meanwhile.", kind: "box" };
  }
  if (notice.includes("own voice is reading")) {
    return { text: `${reader === "your phone’s voice" ? "The voice" : reader} couldn’t be reached. Your phone’s own voice is reading instead.`, kind: "box" };
  }
  // Stopped, or a part passed over, with no signal: the sound was never saved here.
  if (offline && (notice.includes("can’t be reached") || notice.includes("couldn’t be read aloud"))) {
    return NO_SIGNAL;
  }
  return { text: notice, kind: "box" };
}

/** A word to the listener, like why another voice is reading. */
function Notice({ text, style }: { text: string; style?: React.CSSProperties }) {
  const reader = voiceName(useVoice().voice);
  const trouble = troubleOf(text, reader);
  if (trouble.kind === "aside") {
    return <p role="status" className="rub" style={{ fontSize: 16, lineHeight: 1.25, ...style }}>{trouble.text}</p>;
  }
  const red = trouble.kind === "signal";
  return (
    <div
      role="status"
      style={{
        display: "flex", gap: 10, alignItems: "center", border: `1px solid var(${red ? "--red" : "--ink"})`, padding: "10px 12px", minHeight: 56,
        fontSize: 17, textAlign: "left", color: red ? "var(--red)" : undefined, ...style,
      }}
    >
      <span style={{ display: "grid", flexShrink: 0 }}>{red ? <PIc name="nosignal" size={20} /> : <Ic name="x" size={20} />}</span>
      <span style={{ flex: 1, lineHeight: 1.25, fontStyle: red ? "italic" : undefined }}>{trouble.text}</span>
    </div>
  );
}

// ── The player in a page (the same box as the small player, where a page wants one) ──

export function PlayerBar({
  narration,
  title,
}: {
  narration: Narration;
  /** Night pages now follow the app's own setting; kept so callers need no change. */
  dark?: boolean;
  title?: string;
}) {
  const { supported, status, index, count, current } = narration;
  const speed = useSpeedStep();

  if (!supported) {
    return <p className="rub" style={{ fontSize: 16 }}>This browser can’t read aloud.</p>;
  }
  const playing = status === "playing";

  return (
    <div style={{ border: "1px solid var(--ink)", padding: 3, background: "var(--paper)" }}>
      <div style={{ border: "1px solid var(--ink)", padding: "8px 8px 8px 12px", display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="sc" style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {current?.label ?? title ?? "Listen"}
          </div>
          <VoiceWave envelope={narration.envelope} text={narration.current?.text} getPlayFrac={narration.getPlayFrac} playing={playing} loading={narration.loading} height={26} />
        </div>
        <button className="tab sc pw-player-btn" onClick={speed.step} aria-label={speed.spoken}>{speed.label}</button>
        {count > 1 && (
          <button className="ib pw-player-btn" onClick={narration.prev} disabled={index === 0} aria-label="The part before"><PIc name="prev" size={20} /></button>
        )}
        <button className="ib pw-player-btn" onClick={narration.toggle} aria-label={playing ? "Pause" : "Play"} style={{ border: "1px solid var(--ink)" }}>
          <Ic name={playing ? "pause" : "play"} size={20} />
        </button>
        {count > 1 && (
          <button className="ib pw-player-btn" onClick={narration.next} disabled={index >= count - 1} aria-label="The next part"><PIc name="next" size={20} /></button>
        )}
      </div>
      {narration.notice && <Notice text={narration.notice} style={{ margin: "3px 0 0" }} />}
    </div>
  );
}

// ── Following the voice (design/boards/Follower.html) ─────────────────────────

/**
 * Renders `text` word by word. The word being spoken is red and underlined and nothing
 * else moves; a red rule in the margin marks the paragraph being read. The page scrolls
 * only when the red word nears the bottom, and then by a few lines. Tapping a word reads
 * from there. `wordOffset` accounts for any words spoken before this text within the same
 * segment (e.g. a title or antiphon read aloud ahead of the body).
 */
export function SpokenText({
  text,
  active,
  wordIndex,
  wordOffset = 0,
  as: Tag = "p",
  className,
  style,
  autoScroll = true,
  read = false,
  rule = true,
  onWord,
}: {
  text: string;
  active: boolean;
  wordIndex: number;
  wordOffset?: number;
  /** Night pages now follow the app's own setting; kept so callers need no change. */
  dark?: boolean;
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  autoScroll?: boolean;
  /** Already read: the words turn soft. */
  read?: boolean;
  /** The red rule in the margin while this is read. Never drawn on a `span` or `strong`, or inside a `.box`. */
  rule?: boolean;
  /** The word's place in this passage, including wordOffset. Omit for silent text. */
  onWord?: (word: number) => void;
}) {
  const tokens = useMemo(() => text.split(/(\s+)/), [text]);
  const activeRef = useRef<HTMLSpanElement | null>(null);
  const local = active ? wordIndex - wordOffset : -1;
  const [cursor, setCursor] = useState(0);

  useEffect(() => {
    if (!active || local < 0 || !autoScroll) return;
    if (activeRef.current) followWord(activeRef.current);
  }, [local, active, autoScroll]);

  const tap = (e: React.MouseEvent<HTMLElement>) => {
    // Dragging to copy a passage or long-pressing a word should stay silent.
    if (!onWord || e.defaultPrevented || e.button !== 0 || window.getSelection()?.isCollapsed === false) return;
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-w]");
    let index = target?.dataset.w;
    if (index === undefined) {
      // A finger can land in a space between words. Stay on this line and
      // ignore taps well out in the margin.
      let best = 14;
      for (const word of e.currentTarget.querySelectorAll<HTMLElement>(":scope > [data-w]")) {
        for (const rect of word.getClientRects()) {
          if (e.clientY < rect.top || e.clientY > rect.bottom) continue;
          const distance = Math.max(rect.left - e.clientX, e.clientX - rect.right, 0);
          if (distance < best) { best = distance; index = word.dataset.w; }
        }
      }
    }
    if (index !== undefined) onWord(wordOffset + Number(index));
  };

  // One tab stop per passage. The arrow keys move without starting audio.
  const navigate = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!onWord || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const word = e.target as HTMLElement;
    if (word.dataset.w === undefined) return;
    const index = Number(word.dataset.w);
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!e.repeat) onWord(wordOffset + index);
      return;
    }
    const dest = e.key === "ArrowLeft" ? word.previousElementSibling
      : e.key === "ArrowRight" ? word.nextElementSibling
      : e.key === "Home" ? e.currentTarget.firstElementChild
      : e.key === "End" ? e.currentTarget.lastElementChild : null;
    if (!(dest instanceof HTMLElement) || dest.dataset.w === undefined) return;
    e.preventDefault();
    setCursor(Number(dest.dataset.w));
    dest.focus();
  };

  const tappable = !!onWord;
  const wordCount = useMemo(() => countWords(text), [text]);
  const focusWord = cursor < wordCount ? cursor : 0;
  const classes = [
    className,
    active && "pw-spoken-on",
    active && !rule && "pw-norule",
    read && !active && "pw-spoken-read",
    tappable && "pw-spoken-tap",
  ].filter(Boolean).join(" ") || undefined;

  let wi = -1;
  return (
    <Tag className={classes} style={style} onClick={tappable ? tap : undefined} onKeyDown={tappable ? navigate : undefined}>
      {tokens.map((tok, i) => {
        if (tok === "" || /^\s+$/.test(tok)) return tok;
        wi++;
        const on = wi === local;
        const focusable = tappable && wi === focusWord;
        return (
          <span key={i} data-w={wi} ref={on ? activeRef : undefined} className={on ? "pw-now" : undefined}
            tabIndex={tappable ? (focusable ? 0 : -1) : undefined}
            role={focusable ? "button" : undefined}
            aria-description={focusable ? "Read from this word. Use left and right arrows to choose another word." : undefined}>
            {tok}
          </span>
        );
      })}
    </Tag>
  );
}

/** Convenience: hook + bar wired together for linear content. */
export function PrayerPlayer({
  segments,
  rate,
  dark = false,
  title,
}: {
  segments: NarrationSegment[];
  rate?: number;
  dark?: boolean;
  title?: string;
}) {
  const narration = useNarration({ segments, rate });
  return <PlayerBar narration={narration} dark={dark} title={title} />;
}

// ── Registering what is read, and the lock screen ─────────────────────────────

/** Pages call this to register their narration for the small player. */
export function useRegisterNarration(narration: Narration, title: string, dark = false, illustration?: IllustrationKey, mood: Mood = moodOfPrayer(title)) {
  const { register, unregister, changed } = useNowPlaying();
  // Keep a mutable ref so the getter always returns the latest narration
  // without needing to re-register on every render.
  const narrationRef = useRef(narration);
  useEffect(() => { narrationRef.current = narration; });
  const getterRef = useRef(() => narrationRef.current);
  useEffect(() => {
    register(getterRef.current, title, dark, illustration, mood);
    return () => unregister(getterRef.current);
  }, [register, unregister, title, dark, illustration, mood]);
  // When several narrations are mounted at once (the devotions page renders one
  // per prayer), the single now-playing slot belongs to the last one registered.
  // Whichever narration actually starts playing must claim the slot, or the
  // small player and OS media session bind to an idle sibling.
  const active = narration.status !== "idle";
  useEffect(() => {
    if (active) register(getterRef.current, title, dark, illustration, mood);
  }, [active, register, title, dark, illustration, mood]);
  // The music and the lock screen must hear of it even when nothing is drawn.
  const { status, index } = narration;
  useEffect(() => { changed(getterRef.current); }, [changed, status, index]);
}

/** The app's icon: the picture on the lock screen for a prayer with no cover of its own. */
const LOCK_ART = [
  { src: "/apple-icon", sizes: "180x180", type: "image/png" },
  { src: "/icon/512", sizes: "512x512", type: "image/png" },
];

/**
 * Bridges the active narration to the OS Media Session so playback continues
 * when the screen locks or the app is backgrounded, and the lock-screen / media
 * notification shows the prayer with working play/pause/skip controls: its title,
 * "Prayer Warrior · read by <voice>", the time gone and the time left, and its cover
 * (lib/covers.ts), which changes with each mystery of the Rosary and each reading.
 *
 * This only helps the cloud-voice engine, which plays through a real <audio>
 * element the OS can keep alive in the background. The device voice
 * (speechSynthesis) is suspended by the OS on lock and cannot be revived by any
 * web API — there is nothing to bridge there.
 *
 * Rendered once, globally (in AppShell). Renders no DOM.
 */
export function MediaSessionManager() {
  const np = useNowPlayingLive();
  // Keep the latest narration in a ref so the (once-registered) OS action
  // handlers always drive the live controls.
  const narrationRef = useRef(np.narration);
  useEffect(() => { narrationRef.current = np.narration; });

  const supported = typeof navigator !== "undefined" && "mediaSession" in navigator;

  // Register OS action handlers once.
  useEffect(() => {
    if (!supported) return;
    const ms = navigator.mediaSession;
    const withNarration = (fn: (n: Narration) => void) => () => {
      const n = narrationRef.current;
      if (n) fn(n);
    };
    const handlers: [MediaSessionAction, () => void][] = [
      ["play", withNarration((n) => (n.status === "paused" ? n.resume() : n.play()))],
      ["pause", withNarration((n) => n.pause())],
      ["previoustrack", withNarration((n) => n.prev())],
      ["nexttrack", withNarration((n) => n.next())],
      ["stop", withNarration((n) => n.stop())],
    ];
    for (const [action, handler] of handlers) {
      try { ms.setActionHandler(action, handler); } catch { /* unsupported action */ }
    }
    return () => {
      for (const [action] of handlers) {
        try { ms.setActionHandler(action, null); } catch { /* ignore */ }
      }
    };
  }, [supported]);

  const status = np.narration?.status ?? "idle";
  const title = np.title;
  const segLabel = np.narration?.current?.label;
  const cover = coverOf(title, np.narration?.current);
  const reader = useReaderName(np.narration);

  // Refresh the now-playing details when the prayer, the part or the voice changes.
  const lastMetaKey = useRef("");
  useEffect(() => {
    if (!supported || status === "idle") return;
    const key = `${title}|${segLabel ?? ""}|${reader}|${cover}`;
    if (key === lastMetaKey.current) return;
    lastMetaKey.current = key;
    const name = title || "Prayer";
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: segLabel && segLabel !== name ? `${name} · ${segLabel}` : name,
        artist: `Prayer Warrior · read by ${reader}`,
        album: "Prayer Warrior",
        artwork: cover ? [{ src: coverSrc(cover), sizes: `${COVER_SIZE}x${COVER_SIZE}`, type: "image/jpeg" }] : LOCK_ART,
      });
    } catch { /* MediaMetadata unavailable */ }
  }, [supported, status, title, segLabel, reader, cover]);

  // Mirror playback state so the OS shows the right play/pause affordance.
  useEffect(() => {
    if (!supported) return;
    navigator.mediaSession.playbackState =
      status === "playing" ? "playing" : status === "paused" ? "paused" : "none";
  }, [supported, status]);

  // The time gone and the time left. A prayer is read as many short recordings, so the
  // phone cannot know its length and drew dashes. It counts on by itself between these,
  // so it is told again only when it would be off: a skip, another speed, a slow load.
  const elapsed = np.narration?.elapsed ?? 0;
  const duration = np.narration?.duration ?? 0;
  const told = useRef({ at: 0, elapsed: -10, duration: 0, status: "" });
  useEffect(() => {
    if (!supported || status === "idle" || !(duration > 0)) return;
    const now = Date.now(), last = told.current;
    const due = last.elapsed + (last.status === "playing" ? (now - last.at) / 1000 : 0);
    if (status === last.status && Math.abs(duration - last.duration) < 1 && Math.abs(elapsed - due) < 2) return;
    told.current = { at: now, elapsed, duration, status };
    try {
      navigator.mediaSession.setPositionState({ duration, position: Math.min(elapsed, duration), playbackRate: 1 });
    } catch { /* an older phone */ }
  }, [supported, status, elapsed, duration]);

  return null;
}

// ── The Listen button on a page (design/boards/Listening.html) ────────────────

/** A "Listen to X" button that pages render instead of an inline PlayerBar. */
export function ListenButton({
  narration,
  label = "Listen",
}: {
  narration: Narration;
  label?: string;
  /** Night pages now follow the app's own setting; kept so callers need no change. */
  dark?: boolean;
}) {
  const speed = useSpeedStep();
  const active = narration.status !== "idle";

  // Loading: true between pressing play and audio/speech actually starting.
  const loading = narration.loading;

  if (!narration.supported) return null;

  const handleClick = () => {
    // `play()` with no argument picks up at the current segment — which may have
    // been restored from a previous visit — instead of always restarting at 0.
    if (active) narration.toggle();
    else narration.play();
  };

  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
      <button
        className="btn btn2"
        onClick={handleClick}
        // Never disabled: pressing it while loading cancels the pending segment.
        // A disabled control with nothing to re-enable it is how playback got
        // stuck after a pause.
        aria-busy={loading}
        style={{ minHeight: 44, fontSize: 14, padding: "6px 18px", cursor: loading ? "wait" : undefined }}
      >
        <span style={{ display: "grid", flexShrink: 0 }}><Ic name={narration.status === "playing" ? "pause" : "play"} size={16} /></span>
        {loading ? "Loading…" : active ? (narration.status === "playing" ? "Pause" : "Resume") : label}
      </button>
      <button className="tab sc pw-player-btn" onClick={speed.step} aria-label={speed.spoken} style={{ fontSize: 17, minWidth: 30, justifyContent: "center" }}>
        {speed.label}
      </button>
      {active && (
        <button className="ib pw-player-btn" onClick={narration.stop} aria-label="Stop reading"><Ic name="x" size={20} /></button>
      )}
      {/* While it plays, the small player says it. */}
      {!active && narration.notice && <Notice text={narration.notice} style={{ flexBasis: "100%" }} />}
    </div>
  );
}

// ── The small player, above the bottom bar (design/boards/Wave.html, Listening.html) ──

/** Rendered in AppShell: sits above the tabs on any page while a voice is reading. Tap it to open the full player. */
export function FloatingPlayer() {
  const { narration, title, mood } = useNowPlayingLive();
  const [expanded, setExpanded] = useState(false);
  const speed = useSpeedStep();
  const reader = useReaderName(narration);

  // Close full-screen when playback stops (must use effect, not during render).
  const idle = !narration || narration.status === "idle";
  useEffect(() => {
    if (!idle) return watchForScrolling();
  }, [idle]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (idle) setExpanded(false); }, [idle]);

  if (idle) return null;

  const playing = narration.status === "playing";

  if (expanded) {
    return <FullScreenPlayer narration={narration} title={title} mood={mood ?? null} onCollapse={() => setExpanded(false)} />;
  }

  return (
    <div
      className="pw-floating-player"
      role="region"
      aria-label="Now reading"
      style={{
        position: "fixed",
        left: 12,
        right: 12,
        bottom: "calc(80px + env(safe-area-inset-bottom, 0px))",
        zIndex: 45,
        background: "var(--paper)",
        color: "var(--ink)",
        border: "1px solid var(--ink)",
        padding: 3,
        boxShadow: "0 6px 18px rgba(30,20,10,.18)",
      }}
    >
      <div style={{ border: "1px solid var(--ink)", padding: "8px 8px 8px 12px", display: "flex", alignItems: "center", gap: 8 }}>
        <button
          onClick={() => setExpanded(true)}
          aria-label={`Open the player: ${narration.current?.label ?? title}`}
          style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 9, textAlign: "left", background: "none", border: 0, padding: 0 }}
        >
          <BookPicture title={title} label={narration.current?.label} />
          <span style={{ flex: 1, minWidth: 0 }}>
          <span className="rub" style={{ display: "block", fontSize: 15, lineHeight: 1.1 }}>
            Reading aloud · {reader}
          </span>
          <span className="sc" style={{ display: "block", fontSize: 19, fontWeight: 600, lineHeight: 1.1, ...(title === "The Bible" ? {} : { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }) }}>
            {narration.current?.label ?? title}
          </span>
          <span style={{ display: "block", marginTop: 4 }}>
            <VoiceWave envelope={narration.envelope} text={narration.current?.text} getPlayFrac={narration.getPlayFrac} playing={playing} loading={narration.loading} height={22} />
          </span>
          </span>
        </button>
        <button className="tab sc pw-player-btn" onClick={speed.step} aria-label={speed.spoken} style={{ minWidth: 30, justifyContent: "center" }}>{speed.label}</button>
        <button className="ib pw-player-btn" onClick={narration.toggle} aria-label={playing ? "Pause" : "Play"} style={{ border: "1px solid var(--ink)" }}>
          <Ic name={playing ? "pause" : "play"} size={20} />
        </button>
        <button className="ib pw-player-btn" onClick={narration.stop} aria-label="Stop reading"><Ic name="x" size={20} /></button>
      </div>
      {narration.notice && <Notice text={narration.notice} style={{ margin: "3px 0 0" }} />}
    </div>
  );
}

// ── The full player (design/boards/Player.html, NightPlayer.html) ─────────────

/** One passage of what is being read. Only the one being spoken is redrawn as the words go by. */
const PlayerPassage = memo(function PlayerPassage({
  i, text, now, read, word, readFrom,
}: { i: number; text: string; now: boolean; read: boolean; word: number; readFrom: (i: number, word: number) => void }) {
  const onWord = useCallback((w: number) => readFrom(i, w), [readFrom, i]);
  return (
    <SpokenText text={text} active={now} wordIndex={word} read={read} onWord={onWord} style={{ fontSize: 22, lineHeight: 1.5, whiteSpace: "pre-line" }} />
  );
});

/** Voices grouped as on the Voices board, and the reading speed. */
function VoiceAndSpeed({ onClose }: { onClose: () => void }) {
  const { voice, setVoice, speed, setSpeed } = useVoice();
  return (
    <div
      onClick={onClose}
      style={{ position: "absolute", inset: 0, zIndex: 10, maxWidth: "none", display: "flex", flexDirection: "column", justifyContent: "flex-end", background: "color-mix(in srgb, var(--cover) 45%, transparent)" }}
    >
      <div
        role="dialog"
        aria-label="Voice and speed"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--paper)", borderTop: "1px solid var(--ink)", maxHeight: "78%", display: "flex", flexDirection: "column",
          width: "100%", maxWidth: 560, margin: "0 auto", padding: "6px 22px max(env(safe-area-inset-bottom, 0px), 16px)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 48 }}>
          <span className="sc" style={{ fontSize: 19, fontWeight: 600 }}>Voice and speed</span>
          <button className="ib pw-player-btn" onClick={onClose} aria-label="Close" autoFocus style={{ marginRight: -10 }}><Ic name="x" /></button>
        </div>
        <div style={{ overflowY: "auto", minHeight: 0, display: "flex", flexDirection: "column", gap: 14, paddingBottom: 6 }}>
          <section>
            <div className="hr"><h2 className="caps" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>Reading speed</h2></div>
            <div role="radiogroup" aria-label="Reading speed" style={{ display: "flex", justifyContent: "space-around", marginTop: 4 }}>
              {SPEEDS.map((s) => (
                <button key={s} role="radio" aria-checked={s === speed} className={`tab sc${s === speed ? " on" : ""}`} onClick={() => setSpeed(s)} style={{ fontSize: 19, minWidth: 44, justifyContent: "center" }}>
                  {s}×
                </button>
              ))}
            </div>
          </section>
          {VOICE_TIERS.map((tier) => (
            <section key={tier}>
              <div className="hr"><h2 className="caps" style={{ margin: 0, fontSize: 14, textAlign: "center" }}>{TIER_NAME[tier]}</h2></div>
              <div role="radiogroup" aria-label={TIER_NAME[tier]} style={{ marginTop: 8, borderBottom: "1px solid var(--edge)" }}>
                {VOICES.filter((v) => v.tier === tier).map((v) => {
                  const on = v.id === voice;
                  return (
                    <button
                      key={v.id}
                      role="radio"
                      aria-checked={on}
                      onClick={() => { setVoice(v.id); onClose(); }}
                      style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 54, width: "100%", textAlign: "left", background: "none", border: 0, borderTop: "1px solid var(--edge)", padding: 0 }}
                    >
                      <span className="ck" style={{ borderRadius: "50%" }}>
                        {on && <span style={{ width: 12, height: 12, borderRadius: "50%", background: "var(--red)" }} />}
                      </span>
                      <span style={{ flex: 1 }}>
                        <span style={{ fontSize: 21, fontWeight: on ? 600 : 500 }}>{v.name}</span>
                        <span className="soft" style={{ display: "block", fontStyle: "italic", fontSize: 16, lineHeight: 1.1 }}>{v.desc.replace(" & ", " and ")} · {v.gender}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function FullScreenPlayer({
  narration,
  title,
  mood,
  onCollapse,
}: {
  narration: Narration;
  title: string;
  mood: Mood | null;
  onCollapse: () => void;
}) {
  const speed = useSpeedStep();
  const reader = useReaderName(narration);
  const [sheet, setSheet] = useState<"voice" | "music" | null>(null);
  const { choice } = useMusicSetting();

  const { status, index, count, current } = narration;
  const playing = status === "playing";
  const part = current?.label && current.label !== title ? current.label : null;
  const passages = narration.segments ?? (current ? [current] : []);

  // A word was tapped: the voice reads from there.
  const { playFromWord, play } = narration;
  const chosenPassage = useRef<number | null>(null);
  const readFrom = useCallback((i: number, word: number) => {
    chosenPassage.current = i;
    if (playFromWord) playFromWord(i, word);
    else play(i);
  }, [playFromWord, play]);

  // Open at the paragraph being read; when the voice moves on out of sight, go with it.
  const textRef = useRef<HTMLDivElement | null>(null);
  const opened = useRef(false);
  useEffect(() => {
    const el = textRef.current?.querySelector<HTMLElement>(".pw-spoken-on");
    // A tap is already in view. Don't pull a long paragraph back to its start.
    if (el && chosenPassage.current !== index) followBlock(el, !opened.current);
    chosenPassage.current = null;
    opened.current = true;
  }, [index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { if (sheet) setSheet(null); else onCollapse(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sheet, onCollapse]);

  return (
    <div
      className="pw-fullscreen-player"
      role="dialog"
      aria-modal="true"
      aria-label="The player"
      style={{ position: "fixed", inset: 0, zIndex: 200, background: "var(--paper)", color: "var(--ink)", display: "flex", flexDirection: "column", overflow: "hidden" }}
    >
      <header style={{ padding: "max(env(safe-area-inset-top, 0px), 14px) 12px 0" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button className="ib pw-player-btn" onClick={onCollapse} aria-label="Close the player" autoFocus><Ic name="down" /></button>
          <div style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", justifyContent: "center", gap: 10, textAlign: "center" }}>
            <BookPicture title={title} label={current?.label} />
            <div style={{ minWidth: 0 }}>
              <div className="sc" style={{ fontSize: 19, fontWeight: 600, letterSpacing: ".04em", lineHeight: 1.1 }}>{part ?? title}</div>
              <div className="rub" style={{ fontSize: 15, lineHeight: 1.2 }}>{part ? `${title} · read by ${reader}` : `Read by ${reader}`}</div>
            </div>
          </div>
          <button className="ib pw-player-btn" onClick={() => setSheet("voice")} aria-label="Voice and speed"><Ic name="sliders" /></button>
        </div>
        <div style={{ margin: "10px 10px 0", borderTop: "1px solid var(--red)", borderBottom: "1px solid var(--red)", height: 4 }} />
      </header>

      <div
        ref={textRef}
        className="pw-player-text"
        style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "18px 22px 18px", display: "flex", flexDirection: "column", gap: 12, fontSize: 22, lineHeight: 1.5 }}
      >
        {passages.map((p, i) => (
          <PlayerPassage key={p.id ?? i} i={i} text={p.text} now={i === index} read={i < index} word={i === index ? narration.wordIndex : -1} readFrom={readFrom} />
        ))}
      </div>

      <div
        className="pw-player-foot"
        style={{ padding: "14px 22px max(env(safe-area-inset-bottom, 0px), 22px)", borderTop: "1px solid var(--edge)", display: "flex", flexDirection: "column", gap: 12, background: "var(--paper)" }}
      >
        {narration.notice && <Notice text={narration.notice} />}
        <button type="button" className="pw-player-btn" onClick={() => setSheet("music")}
          style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 44, width: "100%", border: "1px solid var(--ink)", background: "none", padding: "0 12px", fontSize: 19 }}>
          <span className="red" style={{ display: "grid" }}><Ic name="note" size={20} /></span>
          <span className="sc" style={{ fontWeight: 600 }}>Music</span>
          <span className="lead" aria-hidden="true" style={{ flex: 1 }} />
          <span style={{ fontStyle: "italic" }}>{musicName(choice, mood)}</span>
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span className="sc" style={{ fontSize: 16, minWidth: 34 }}>{fmtTime(narration.elapsed)}</span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <VoiceWave envelope={narration.envelope} text={narration.current?.text} getPlayFrac={narration.getPlayFrac} playing={playing} loading={narration.loading} height={48} />
          </div>
          <span className="sc soft" style={{ fontSize: 16, minWidth: 34, textAlign: "right" }}>{fmtTime(narration.duration)}</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <button className="tab sc pw-player-btn" onClick={speed.step} aria-label={speed.spoken} style={{ width: 52, fontSize: 19 }}>{speed.label}</button>
          <button className="ib pw-player-btn" onClick={narration.prev} disabled={index === 0} aria-label="The part before"><PIc name="prev" /></button>
          <button className="pw-player-main pw-player-btn" onClick={narration.toggle} aria-label={playing ? "Pause" : "Play"}>
            <Ic name={playing ? "pause" : "play"} size={26} stroke={2} />
          </button>
          <button className="ib pw-player-btn" onClick={narration.next} disabled={index >= count - 1} aria-label="The next part"><PIc name="next" /></button>
          <button className="tab sc pw-player-btn" onClick={() => { narration.stop(); onCollapse(); }} aria-label="Stop reading" style={{ width: 52, fontSize: 17, justifyContent: "flex-end" }}>Stop</button>
        </div>
        <p className="rub pw-player-hint" style={{ fontSize: 16, textAlign: "center" }}>Tap any word to read from there.</p>
      </div>

      {sheet === "voice" && <VoiceAndSpeed onClose={() => setSheet(null)} />}
      {sheet === "music" && <MusicSheet onClose={() => setSheet(null)} />}
    </div>
  );
}
