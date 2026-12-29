"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LucideIcon } from "./UI";
import { useVoice } from "./VoiceProvider";
import { VOICES, voiceName } from "@/lib/voices";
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
 *  then served from cache. */
function ttsUrl(text: string, rate?: number, voice?: string): string {
  const params = new URLSearchParams({ text });
  if (rate && rate > 0) params.set("rate", String(rate));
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
}

const SILENT: ReaderState = { status: "idle", index: 0, frac: 0, word: -1, loading: false, notice: null, envelope: null };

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
    clipUrl: cloud ? (text) => ttsUrl(text, rate, voice) : null,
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
  // the segment is stored too. The device voice can't seek, so it restarts the
  // segment — the closest it can get.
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

  const next = useCallback(() => seek((readerRef.current?.state.index ?? 0) + 1), [seek]);
  const prev = useCallback(() => seek((readerRef.current?.state.index ?? 0) - 1), [seek]);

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
  };
}

// ── Waveform "voice track" ────────────────────────────────────────────────────

const WAVE_BARS = 64;
function seededRand(seed: number): number {
  const x = Math.sin(seed * 127.1 + seed * 311.7) * 43758.5453;
  return x - Math.floor(x);
}
const WAVE_HEIGHTS = Array.from({ length: WAVE_BARS }, (_, i) => {
  const t = i / (WAVE_BARS - 1);
  const env = Math.sin(Math.PI * t) ** 0.6;
  const n1 = seededRand(i * 3 + 7) * 0.5;
  const n2 = seededRand(i * 7 + 13) * 0.3;
  const n3 = seededRand(i * 11 + 31) * 0.2;
  const spike = seededRand(i * 17 + 5) > 0.82 ? 0.3 : 0;
  const raw = 0.22 + env * (n1 + n2 + n3 + spike);
  return Math.max(0.08, Math.min(1, raw));
});

/**
 * The live bars. On the cloud voice it scrolls a window of the decoded audio
 * envelope in sync with the playback position, so the wave moves with the voice —
 * tall on syllables, dropping into the pauses. On the device voice (no decodable
 * stream) it scrolls a synthesized level. Idle shows a calm static shape.
 */
function useScopeBars(
  bars: number,
  playing: boolean,
  envelope?: number[] | null,
  getPlayFrac?: () => number,
  getLevel?: () => number,
  idle?: number[],
): number[] {
  const [frame, setFrame] = useState<number[]>(() => new Array(bars).fill(0));
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = 0;
    const scroll = new Array(bars).fill(0);
    const loop = (t: number) => {
      if (t - last > 33) {
        last = t;
        if (envelope && envelope.length && getPlayFrac) {
          // Window of the real envelope around the playback position — mostly the
          // recent past with a little of what's coming, so it's always populated.
          const idx = Math.floor(getPlayFrac() * envelope.length);
          const lookahead = Math.floor(bars * 0.22);
          const out = new Array(bars);
          for (let i = 0; i < bars; i++) {
            const e = idx - bars + 1 + lookahead + i;
            out[i] = e >= 0 && e < envelope.length ? envelope[e] : 0;
          }
          setFrame(out);
        } else if (getLevel) {
          scroll.push(getLevel());
          scroll.shift();
          setFrame(scroll.slice());
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [playing, envelope, getPlayFrac, getLevel, bars]);
  return playing ? frame : (idle ?? frame);
}

function Waveform({
  dark, playing, getLevel, envelope, getPlayFrac,
}: { dark?: boolean; playing?: boolean; getLevel?: () => number; envelope?: number[] | null; getPlayFrac?: () => number }) {
  const rest = dark ? "rgba(239,230,214,0.18)" : "var(--stone-300)";
  const live = dark ? "var(--gold)" : "var(--gold-deep)";
  const bars = useScopeBars(WAVE_BARS, !!playing, envelope, getPlayFrac, getLevel, WAVE_HEIGHTS.map((h) => h * 0.5));
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 1.5, height: 28 }}>
      {bars.map((lv, i) => {
        const recency = i / (WAVE_BARS - 1);
        const h = Math.max(0.06, Math.min(1, lv));
        return (
          <span key={i} style={{ flex: 1, minWidth: 1.5, maxWidth: 3.5, height: `${Math.round(h * 100)}%`, borderRadius: 1, background: playing ? live : rest, opacity: playing ? 0.5 + 0.5 * recency : 0.4 }} />
        );
      })}
    </div>
  );
}

// ── Player bar UI ─────────────────────────────────────────────────────────────

export function PlayerBar({
  narration,
  dark = false,
  title,
}: {
  narration: Narration;
  dark?: boolean;
  title?: string;
}) {
  const { supported, status, index, count, current } = narration;
  const { speed, setSpeed } = useVoice();
  const cycleSpeed = () => {
    const i = SPEEDS.indexOf(speed);
    setSpeed(SPEEDS[(i + 1) % SPEEDS.length] ?? 1);
  };
  const speedLabel = `${Number.isInteger(speed) ? speed : speed.toString().replace(/0+$/, "")}×`;

  if (!supported) {
    return (
      <div
        style={{
          fontFamily: "var(--font-body)",
          fontSize: 13,
          color: dark ? "rgba(236,227,204,0.55)" : "var(--stone-400)",
          fontStyle: "italic",
        }}
      >
        Voice narration isn’t available in this browser.
      </div>
    );
  }

  const fg = dark ? "var(--gold-bright)" : "var(--ink)";
  const accent = dark ? "var(--gold)" : "var(--gold-deep)";
  const subtle = dark ? "rgba(236,227,204,0.45)" : "var(--stone-400)";
  const border = dark ? "1px solid rgba(239,230,214,.12)" : "1px solid var(--stone-200)";
  const surface = dark ? "rgba(239,230,214,0.05)" : "var(--bone-raised)";
  const playing = status === "playing";

  return (
    <div style={{
      display: "flex",
      alignItems: "center",
      gap: 10,
      padding: "10px 14px",
      borderRadius: 16,
      border,
      background: surface,
      boxShadow: dark ? "none" : "var(--shadow-sm)",
    }}>
      {/* Play/pause */}
      <button
        onClick={narration.toggle}
        aria-label={playing ? "Pause" : "Play"}
        style={{
          width: 40,
          height: 40,
          borderRadius: "50%",
          border: "none",
          background: dark ? "rgba(239,230,214,0.12)" : "var(--gold-faint)",
          color: accent,
          cursor: "pointer",
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
        }}
      >
        {narration.loading
          ? <span style={{ animation: "oraSpin 1s linear infinite", display: "grid", placeItems: "center" }}><LucideIcon name="loader" size={18} /></span>
          : <LucideIcon name={playing ? "pause" : "play"} size={18} />}
      </button>

      {/* Waveform + label */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          display: "flex",
          alignItems: "baseline",
          justifyContent: "space-between",
          gap: 8,
          marginBottom: 4,
        }}>
          <div style={{
            fontFamily: "var(--font-display)",
            fontSize: 13,
            fontWeight: 600,
            color: fg,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
            lineHeight: 1,
          }}>
            {current?.label ?? title ?? "Listen"}
          </div>
          {count > 1 && (
            <div style={{
              fontFamily: "var(--font-display)",
              fontSize: 13,
              color: subtle,
              flexShrink: 0,
              fontVariantNumeric: "tabular-nums",
              lineHeight: 1,
            }}>
              {index + 1}/{count}
            </div>
          )}
        </div>
        <Waveform dark={dark} playing={playing} getLevel={narration.getLevel} envelope={narration.envelope} getPlayFrac={narration.getPlayFrac} />
      </div>

      {/* Skip controls */}
      {count > 1 && (
        <div style={{ display: "flex", gap: 2, flexShrink: 0 }}>
          <button
            onClick={narration.prev}
            aria-label="Previous"
            disabled={index === 0}
            style={{
              width: 30,
              height: 30,
              borderRadius: "50%",
              border: "none",
              background: "transparent",
              color: index === 0 ? (dark ? "rgba(239,230,214,0.15)" : "var(--stone-300)") : (dark ? "rgba(239,230,214,0.5)" : "var(--ink-500)"),
              cursor: index === 0 ? "default" : "pointer",
              display: "grid",
              placeItems: "center",
            }}
          >
            <LucideIcon name="skip-back" size={14} />
          </button>
          <button
            onClick={narration.next}
            aria-label="Next"
            disabled={index >= count - 1}
            style={{
              width: 30,
              height: 30,
              borderRadius: "50%",
              border: "none",
              background: "transparent",
              color: index >= count - 1 ? (dark ? "rgba(239,230,214,0.15)" : "var(--stone-300)") : (dark ? "rgba(239,230,214,0.5)" : "var(--ink-500)"),
              cursor: index >= count - 1 ? "default" : "pointer",
              display: "grid",
              placeItems: "center",
            }}
          >
            <LucideIcon name="skip-forward" size={14} />
          </button>
        </div>
      )}

      {/* Speed */}
      <button
        onClick={cycleSpeed}
        aria-label={`Reading speed ${speedLabel}`}
        title="Reading speed"
        style={{
          fontFamily: "var(--font-display)",
          fontSize: 13,
          fontWeight: 700,
          letterSpacing: ".02em",
          color: accent,
          flexShrink: 0,
          cursor: "pointer",
          border: "none",
          background: dark ? "rgba(239,230,214,0.08)" : "var(--gold-faint)",
          borderRadius: 999,
          padding: "5px 10px",
          fontVariantNumeric: "tabular-nums",
          lineHeight: 1,
        }}
      >
        {speedLabel}
      </button>
    </div>
  );
}

// ── Follow-along text ─────────────────────────────────────────────────────────

/**
 * Renders `text` word-by-word and highlights the one currently being spoken,
 * scrolling it into view so the reader can follow along. `wordOffset` accounts
 * for any words spoken before this text within the same segment (e.g. a title or
 * antiphon read aloud ahead of the body).
 */
export function SpokenText({
  text,
  active,
  wordIndex,
  wordOffset = 0,
  dark = false,
  as: Tag = "p",
  className,
  style,
  autoScroll = true,
}: {
  text: string;
  active: boolean;
  wordIndex: number;
  wordOffset?: number;
  dark?: boolean;
  as?: React.ElementType;
  className?: string;
  style?: React.CSSProperties;
  autoScroll?: boolean;
}) {
  const tokens = useMemo(() => text.split(/(\s+)/), [text]);
  const activeRef = useRef<HTMLSpanElement | null>(null);
  const local = active ? wordIndex - wordOffset : -1;

  useEffect(() => {
    if (!active || local < 0 || !autoScroll) return;
    const el = activeRef.current;
    if (!el) return;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    // Keep the active word comfortably in view — "center" prevents it from
    // sliding under the bottom nav / player on long readings. Pages that fit
    // without scrolling won't move.
    el.scrollIntoView({ block: "center", inline: "nearest", behavior: reduce ? "auto" : "smooth" });
  }, [local, active, autoScroll]);

  const hi: React.CSSProperties = dark
    ? { background: "rgba(239,230,214,0.24)", color: "#FFF8ED", fontWeight: 600 }
    : { background: "rgba(210,107,67,0.20)", color: "var(--gold-deep)", fontWeight: 600 };

  let wi = -1;
  return (
    <Tag className={className} style={style}>
      {tokens.map((tok, i) => {
        if (tok === "" || /^\s+$/.test(tok)) return tok;
        wi++;
        const on = wi === local;
        return (
          <span
            key={i}
            ref={on ? activeRef : undefined}
            style={on
              ? { ...hi, borderRadius: 4, padding: "0.05em 0.14em", margin: "0 -0.14em", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone", transition: "background .1s ease, color .1s ease" }
              : undefined}
          >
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

// ── Floating mini-player (Spotify-style, above bottom nav) ────────────────────

import { useNowPlaying, useNowPlayingLive } from "./NowPlayingProvider";
import type { IllustrationKey } from "@/lib/illustrations";
import { ILLUSTRATIONS } from "@/lib/illustrations";

/** Pages call this to register their narration for the floating player. */
export function useRegisterNarration(narration: Narration, title: string, dark = false, illustration?: IllustrationKey) {
  const { register, unregister } = useNowPlaying();
  // Keep a mutable ref so the getter always returns the latest narration
  // without needing to re-register on every render.
  const narrationRef = useRef(narration);
  useEffect(() => { narrationRef.current = narration; });
  const getterRef = useRef(() => narrationRef.current);
  useEffect(() => {
    register(getterRef.current, title, dark, illustration);
    return () => unregister(getterRef.current);
  }, [register, unregister, title, dark, illustration]);
  // When several narrations are mounted at once (the devotions page renders one
  // per prayer), the single now-playing slot belongs to the last one registered.
  // Whichever narration actually starts playing must claim the slot, or the
  // floating player and OS media session bind to an idle sibling.
  const active = narration.status !== "idle";
  useEffect(() => {
    if (active) register(getterRef.current, title, dark, illustration);
  }, [active, register, title, dark, illustration]);
}

/**
 * Bridges the active narration to the OS Media Session so playback continues
 * when the screen locks or the app is backgrounded, and the lock-screen / media
 * notification shows the prayer with working play/pause/skip controls.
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
  const illustration = np.illustration;

  // Refresh the now-playing metadata when the prayer or segment changes.
  const lastMetaKey = useRef("");
  useEffect(() => {
    if (!supported || status === "idle") return;
    const key = `${title}|${segLabel ?? ""}|${illustration ?? ""}`;
    if (key === lastMetaKey.current) return;
    lastMetaKey.current = key;
    const art = illustration ? ILLUSTRATIONS[illustration].src : undefined;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: title || "Prayer",
        artist: segLabel && segLabel !== title ? segLabel : "Prayer Warrior",
        album: "Prayer Warrior",
        artwork: art ? [{ src: art, sizes: "512x512", type: "image/webp" }] : [],
      });
    } catch { /* MediaMetadata unavailable */ }
  }, [supported, status, title, segLabel, illustration]);

  // Mirror playback state so the OS shows the right play/pause affordance.
  useEffect(() => {
    if (!supported) return;
    navigator.mediaSession.playbackState =
      status === "playing" ? "playing" : status === "paused" ? "paused" : "none";
  }, [supported, status]);

  return null;
}

/** A word to the listener, like why another voice is reading. */
function Notice({ text, dark = false, style }: { text: string; dark?: boolean; style?: React.CSSProperties }) {
  return (
    <div role="status" style={{ fontFamily: "var(--font-body)", fontSize: 14.5, lineHeight: 1.45, color: dark ? "rgba(239,230,214,0.85)" : "var(--ink-500)", ...style }}>
      {text}
    </div>
  );
}

/** A "Listen to X" button that pages render instead of an inline PlayerBar. */
export function ListenButton({
  narration,
  label = "Listen",
  dark = false,
}: {
  narration: Narration;
  label?: string;
  dark?: boolean;
}) {
  const { speed, setSpeed } = useVoice();
  const cycleSpeed = () => {
    const i = SPEEDS.indexOf(speed);
    setSpeed(SPEEDS[(i + 1) % SPEEDS.length] ?? 1);
  };
  const speedLabel = `${Number.isInteger(speed) ? speed : speed.toString().replace(/0+$/, "")}×`;
  const active = narration.status !== "idle";
  const accent = dark ? "var(--gold)" : "var(--gold-deep)";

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
        onClick={handleClick}
        // Never disabled: pressing it while loading cancels the pending segment.
        // A disabled control with nothing to re-enable it is how playback got
        // stuck after a pause.
        aria-busy={loading}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: 10,
          padding: "12px 24px 12px 18px",
          borderRadius: 14,
          border: "none",
          background: active
            ? (dark ? "rgba(239,230,214,0.14)" : "var(--gold-faint)")
            : (dark ? "var(--gilt)" : "var(--gilt)"),
          color: active ? accent : "#FFF8ED",
          cursor: loading ? "wait" : "pointer",
          fontFamily: "var(--font-display)",
          fontSize: 14,
          fontWeight: 700,
          letterSpacing: ".01em",
          transition: "transform .12s, box-shadow .12s",
          boxShadow: active ? "none" : (dark ? "0 4px 16px rgba(200,90,44,0.35)" : "var(--shadow-gold)"),
          opacity: loading ? 0.8 : 1,
        }}
      >
        <span style={{
          width: 28,
          height: 28,
          borderRadius: "50%",
          background: active ? accent : "rgba(255,255,255,0.2)",
          color: active ? "#fff" : "inherit",
          display: "grid",
          placeItems: "center",
          flexShrink: 0,
        }}>
          {loading ? (
            <span style={{ animation: "oraSpin 1s linear infinite", display: "grid", placeItems: "center" }}>
              <LucideIcon name="loader" size={14} />
            </span>
          ) : (
            <LucideIcon name={narration.status === "playing" ? "pause" : "play"} size={14} />
          )}
        </span>
        {loading ? "Loading..." : active ? (narration.status === "playing" ? "Pause" : "Resume") : label}
      </button>
      {active && (
        <button
          onClick={narration.stop}
          aria-label="Stop"
          style={{
            width: 36, height: 36, borderRadius: "50%", border: "none",
            background: dark ? "rgba(239,230,214,0.08)" : "var(--stone-100)",
            color: dark ? "rgba(239,230,214,0.5)" : "var(--stone-400)",
            cursor: "pointer", display: "grid", placeItems: "center",
          }}
        >
          <LucideIcon name="x" size={15} />
        </button>
      )}
      <button
        onClick={cycleSpeed}
        aria-label={`Speed ${speedLabel}`}
        style={{
          fontFamily: "var(--font-display)",
          fontSize: 13,
          fontWeight: 700,
          color: dark ? "var(--gold)" : "var(--gold-deep)",
          cursor: "pointer",
          border: dark ? "1px solid rgba(239,230,214,0.12)" : "1px solid var(--stone-200)",
          background: dark ? "rgba(239,230,214,0.06)" : "var(--bone-raised)",
          borderRadius: 999,
          padding: "7px 12px",
          fontVariantNumeric: "tabular-nums",
          lineHeight: 1,
          whiteSpace: "nowrap",
          flexShrink: 0,
        }}
      >
        {speedLabel}
      </button>
      {/* While it plays, the floating player says it. */}
      {!active && narration.notice && <Notice text={narration.notice} dark={dark} style={{ flexBasis: "100%" }} />}
    </div>
  );
}

/** Rendered in AppShell — floating player above bottom nav with waveform. */
export function FloatingPlayer() {
  const { narration, title, illustration } = useNowPlayingLive();
  const [expanded, setExpanded] = useState(false);

  // Close full-screen when playback stops (must use effect, not during render).
  const idle = !narration || narration.status === "idle";
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (idle) setExpanded(false); }, [idle]);

  if (idle) return null;

  const { status, index, count } = narration;
  const accent = "var(--gold-deep)";
  const playing = status === "playing";

  if (expanded) {
    return <FullScreenPlayer narration={narration} title={title} illustration={illustration} onCollapse={() => setExpanded(false)} />;
  }

  return (
    <div
      className="pw-floating-player"
      onClick={() => setExpanded(true)}
      style={{
        position: "fixed",
        left: 8,
        right: 8,
        bottom: "calc(76px + env(safe-area-inset-bottom, 0px))",
        zIndex: 45,
        borderRadius: 16,
        background: "var(--bone-raised)",
        border: "1px solid var(--stone-200)",
        boxShadow: "0 -4px 24px rgba(45,30,18,0.12), 0 2px 8px rgba(45,30,18,0.08)",
        cursor: "pointer",
      }}
    >
      <div style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "10px 14px",
      }}>
        {/* Play/pause */}
        <button
          onClick={(e) => { e.stopPropagation(); narration.toggle(); }}
          aria-label={playing ? "Pause" : "Play"}
          style={{
            width: 38,
            height: 38,
            borderRadius: "50%",
            border: "none",
            background: "var(--gold-faint)",
            color: accent,
            cursor: "pointer",
            display: "grid",
            placeItems: "center",
            flexShrink: 0,
          }}
        >
          {narration.loading
            ? <span style={{ animation: "oraSpin 1s linear infinite", display: "grid", placeItems: "center" }}><LucideIcon name="loader" size={16} /></span>
            : <LucideIcon name={playing ? "pause" : "play"} size={16} />}
        </button>

        {/* Waveform + label */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            display: "flex",
            alignItems: "baseline",
            justifyContent: "space-between",
            gap: 8,
            marginBottom: 4,
          }}>
            <div style={{
              fontFamily: "var(--font-display)",
              fontSize: 13,
              fontWeight: 600,
              color: "var(--ink)",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
              lineHeight: 1,
            }}>
              {narration.current?.label ?? title}
            </div>
            {count > 1 && (
              <div style={{
                fontFamily: "var(--font-display)",
                fontSize: 13,
                color: "var(--stone-400)",
                flexShrink: 0,
                fontVariantNumeric: "tabular-nums",
                lineHeight: 1,
              }}>
                {index + 1}/{count}
              </div>
            )}
          </div>
          <Waveform playing={playing} getLevel={narration.getLevel} envelope={narration.envelope} getPlayFrac={narration.getPlayFrac} />
        </div>

        {/* Skip */}
        {count > 1 && (
          <div style={{ display: "flex", gap: 2, flexShrink: 0 }}>
            <button
              onClick={(e) => { e.stopPropagation(); narration.prev(); }}
              disabled={index === 0}
              aria-label="Previous"
              style={{
                width: 28, height: 28, borderRadius: "50%", border: "none",
                background: "transparent", cursor: index === 0 ? "default" : "pointer",
                color: index === 0 ? "var(--stone-300)" : "var(--ink-500)",
                display: "grid", placeItems: "center",
              }}
            >
              <LucideIcon name="skip-back" size={13} />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); narration.next(); }}
              disabled={index >= count - 1}
              aria-label="Next"
              style={{
                width: 28, height: 28, borderRadius: "50%", border: "none",
                background: "transparent", cursor: index >= count - 1 ? "default" : "pointer",
                color: index >= count - 1 ? "var(--stone-300)" : "var(--ink-500)",
                display: "grid", placeItems: "center",
              }}
            >
              <LucideIcon name="skip-forward" size={13} />
            </button>
          </div>
        )}

        {/* Stop */}
        <button
          onClick={(e) => { e.stopPropagation(); narration.stop(); }}
          aria-label="Stop"
          style={{
            width: 28, height: 28, borderRadius: "50%", border: "none",
            background: "transparent", cursor: "pointer",
            color: "var(--stone-400)",
            display: "grid", placeItems: "center",
            flexShrink: 0,
          }}
        >
          <LucideIcon name="x" size={15} />
        </button>
      </div>
      {narration.notice && <Notice text={narration.notice} style={{ padding: "0 14px 12px" }} />}
    </div>
  );
}

// ── Full-screen "Now Playing" view ────────────────────────────────────────────

import { Illustration } from "./Illustration";
import { Cross } from "./Sacred";

/** Seconds → m:ss (clamped at 0). */
function fmtTime(sec: number): string {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

const FS_WAVE_BARS = 80;
const FS_WAVE_HEIGHTS = Array.from({ length: FS_WAVE_BARS }, (_, i) => {
  const t = i / (FS_WAVE_BARS - 1);
  const env = Math.sin(Math.PI * t) ** 0.5;
  const n1 = seededRand(i * 3 + 7) * 0.5;
  const n2 = seededRand(i * 7 + 13) * 0.3;
  const n3 = seededRand(i * 11 + 31) * 0.2;
  const spike = seededRand(i * 17 + 5) > 0.82 ? 0.3 : 0;
  const raw = 0.18 + env * (n1 + n2 + n3 + spike);
  return Math.max(0.06, Math.min(1, raw));
});

function FullScreenWaveform({
  playing, getLevel, envelope, getPlayFrac,
}: { playing: boolean; getLevel?: () => number; envelope?: number[] | null; getPlayFrac?: () => number }) {
  const bars = useScopeBars(FS_WAVE_BARS, playing, envelope, getPlayFrac, getLevel, FS_WAVE_HEIGHTS.map((h) => h * 0.5));
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 2, height: 48, padding: "0 4px" }}>
      {bars.map((lv, i) => {
        const h = Math.max(0.06, Math.min(1, lv));
        const op = playing ? 0.5 + 0.5 * (i / (FS_WAVE_BARS - 1)) : 0.4;
        return (
          <span
            key={i}
            style={{
              flex: 1,
              minWidth: 2,
              maxWidth: 4,
              height: `${Math.round(h * 100)}%`,
              borderRadius: 1.5,
              background: "var(--gold)",
              opacity: op,
            }}
          />
        );
      })}
    </div>
  );
}

function FullScreenPlayer({
  narration,
  title,
  illustration,
  onCollapse,
}: {
  narration: Narration;
  title: string;
  illustration?: IllustrationKey;
  onCollapse: () => void;
}) {
  const { speed, setSpeed, voice, setVoice } = useVoice();
  const cycleSpeed = () => {
    const i = SPEEDS.indexOf(speed);
    setSpeed(SPEEDS[(i + 1) % SPEEDS.length] ?? 1);
  };
  const speedLabel = `${Number.isInteger(speed) ? speed : speed.toString().replace(/0+$/, "")}×`;
  const [voiceOpen, setVoiceOpen] = useState(false);

  const { status, index, count, current } = narration;
  const playing = status === "playing";

  return (
    <div
      className="pw-fullscreen-player"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 200,
        background: "var(--surface-ink, #1A130D)",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        overflow: "hidden",
      }}
    >
      {/* Background ambient illustration */}
      {illustration && (
        <div style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          placeItems: "center",
          pointerEvents: "none",
          zIndex: 0,
        }}>
          <Illustration
            name={illustration}
            size={420}
            invertOnDark
            opacity={0.08}
            feather
          />
        </div>
      )}

      {/* Top bar: chevron-down + title + speed */}
      <div style={{
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "env(safe-area-inset-top, 16px) 20px 0",
        paddingTop: "max(env(safe-area-inset-top, 16px), 16px)",
        position: "relative",
        zIndex: 1,
      }}>
        <button
          onClick={onCollapse}
          aria-label="Collapse player"
          style={{
            width: 44, height: 44, borderRadius: "50%", border: "none",
            background: "transparent", cursor: "pointer",
            color: "rgba(239,230,214,0.6)",
            display: "grid", placeItems: "center",
          }}
        >
          <LucideIcon name="chevron-down" size={24} />
        </button>
        <div style={{
          fontFamily: "var(--font-display)",
          fontSize: 13,
          fontWeight: 600,
          letterSpacing: ".04em",
          color: "rgba(239,230,214,0.5)",
          textAlign: "center",
        }}>
          NOW PLAYING
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {/* Voice */}
          <button
            onClick={() => setVoiceOpen(true)}
            aria-label={`Voice: ${voiceName(voice)}`}
            style={{
              display: "inline-flex", alignItems: "center", gap: 6,
              fontFamily: "var(--font-display)", fontSize: 13, fontWeight: 700,
              color: "var(--gold)", cursor: "pointer",
              border: "1px solid rgba(239,230,214,0.12)", background: "rgba(239,230,214,0.06)",
              borderRadius: 999, padding: "7px 12px", lineHeight: 1,
            }}
          >
            <LucideIcon name="mic" size={13} />
            {voiceName(voice)}
          </button>
          {/* Speed */}
          <button
            onClick={cycleSpeed}
            aria-label={`Speed ${speedLabel}`}
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 13,
              fontWeight: 700,
              color: "var(--gold)",
              cursor: "pointer",
              border: "1px solid rgba(239,230,214,0.12)",
              background: "rgba(239,230,214,0.06)",
              borderRadius: 999,
              padding: "7px 14px",
              fontVariantNumeric: "tabular-nums",
              lineHeight: 1,
            }}
          >
            {speedLabel}
          </button>
        </div>
      </div>

      {/* Voice picker sheet */}
      {voiceOpen && (
        <div
          onClick={() => setVoiceOpen(false)}
          style={{ position: "absolute", inset: 0, zIndex: 10, background: "rgba(0,0,0,0.5)", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "var(--bone-raised, #221E1A)", borderTopLeftRadius: 22, borderTopRightRadius: 22,
              maxHeight: "72%", display: "flex", flexDirection: "column",
              padding: "10px 0 max(env(safe-area-inset-bottom, 16px), 16px)",
              boxShadow: "0 -10px 40px rgba(0,0,0,0.5)",
            }}
          >
            <div style={{ width: 38, height: 4, borderRadius: 2, background: "var(--stone-300)", alignSelf: "center", margin: "6px 0 10px" }} />
            <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 13, letterSpacing: ".03em", color: "var(--stone-400)", padding: "0 22px 8px", textTransform: "uppercase" }}>
              Reading Voice
            </div>
            <div style={{ overflowY: "auto", padding: "0 12px" }}>
              {VOICES.map((v) => {
                const on = v.id === voice;
                return (
                  <button
                    key={v.id}
                    onClick={() => { setVoice(v.id); setVoiceOpen(false); }}
                    style={{
                      display: "flex", alignItems: "center", gap: 12, width: "100%", textAlign: "left",
                      padding: "12px 14px", borderRadius: 12, border: "none", cursor: "pointer",
                      background: on ? "var(--gold-faint)" : "transparent",
                    }}
                  >
                    <span style={{ width: 34, height: 34, borderRadius: "50%", flexShrink: 0, display: "grid", placeItems: "center", background: on ? "var(--gilt)" : "var(--stone-100)", color: on ? "#2A2008" : "var(--stone-400)" }}>
                      <LucideIcon name="mic" size={16} />
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", fontFamily: "var(--font-body)", fontWeight: 600, fontSize: 16, color: "var(--ink)" }}>{v.name}</span>
                      <span style={{ display: "block", fontFamily: "var(--font-body)", fontSize: 13, color: "var(--stone-400)", marginTop: 1 }}>{v.desc} · {v.gender}{v.free ? "" : " · Premium"}</span>
                    </span>
                    {on && <span style={{ color: "var(--gold-deep)", display: "grid", placeItems: "center" }}><LucideIcon name="check" size={18} /></span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Central artwork area */}
      <div style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 0,
        width: "100%",
        maxWidth: 400,
        padding: "0 32px",
        position: "relative",
        zIndex: 1,
      }}>
        {/* Illustration card */}
        <div style={{
          width: "100%",
          aspectRatio: "1",
          maxWidth: 320,
          borderRadius: 20,
          background: "rgba(239,230,214,0.04)",
          border: "1px solid rgba(239,230,214,0.08)",
          display: "grid",
          placeItems: "center",
          marginBottom: 36,
          overflow: "hidden",
          boxShadow: "0 20px 60px rgba(0,0,0,0.4)",
          position: "relative",
        }}>
          {illustration ? (
            <Illustration
              name={illustration}
              size={260}
              invertOnDark
              opacity={0.55}
              feather={false}
            />
          ) : (
            <Cross size={100} style={{ color: "rgba(239,230,214,0.15)" }} />
          )}
        </div>

        {/* Title + segment label */}
        <div style={{ textAlign: "center", width: "100%", marginBottom: 8 }}>
          <div style={{
            fontFamily: "var(--font-serif)",
            fontWeight: 500,
            fontSize: 26,
            color: "var(--gold-bright, #EFE6D6)",
            letterSpacing: "-.01em",
            lineHeight: 1.2,
            marginBottom: 6,
          }}>
            {title}
          </div>
          {current?.label && current.label !== title && (
            <div style={{
              fontFamily: "var(--font-body)",
              fontSize: 15,
              color: "rgba(239,230,214,0.5)",
              lineHeight: 1.4,
            }}>
              {current.label}
            </div>
          )}
          {count > 1 && (
            <div style={{
              fontFamily: "var(--font-display)",
              fontSize: 13,
              color: "rgba(239,230,214,0.35)",
              marginTop: 6,
              fontVariantNumeric: "tabular-nums",
            }}>
              {index + 1} of {count}
            </div>
          )}
        </div>
      </div>

      {/* Bottom controls */}
      <div style={{
        width: "100%",
        maxWidth: 400,
        padding: "0 32px",
        paddingBottom: "max(env(safe-area-inset-bottom, 24px), 32px)",
        position: "relative",
        zIndex: 1,
      }}>
        {narration.notice && <Notice text={narration.notice} dark style={{ textAlign: "center", marginBottom: 14 }} />}

        {/* Waveform progress */}
        <div style={{ marginBottom: 8 }}>
          <FullScreenWaveform playing={playing} getLevel={narration.getLevel} envelope={narration.envelope} getPlayFrac={narration.getPlayFrac} />
        </div>

        {/* Running timestamp: elapsed (left) → total length (right) */}
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 24,
          fontFamily: "var(--font-display)",
          fontSize: 13,
          fontVariantNumeric: "tabular-nums",
          color: "rgba(239,230,214,0.55)",
          letterSpacing: ".02em",
        }}>
          <span>{fmtTime(narration.elapsed)}</span>
          <span>{fmtTime(narration.duration)}</span>
        </div>

        {/* Playback controls */}
        <div style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 28,
        }}>
          {/* Previous */}
          <button
            onClick={() => narration.prev()}
            disabled={index === 0}
            aria-label="Previous"
            style={{
              width: 44, height: 44, borderRadius: "50%", border: "none",
              background: "transparent", cursor: index === 0 ? "default" : "pointer",
              color: index === 0 ? "rgba(239,230,214,0.15)" : "rgba(239,230,214,0.6)",
              display: "grid", placeItems: "center",
            }}
          >
            <LucideIcon name="skip-back" size={22} />
          </button>

          {/* Play/Pause — large central button */}
          <button
            onClick={() => narration.toggle()}
            aria-label={playing ? "Pause" : "Play"}
            style={{
              width: 68,
              height: 68,
              borderRadius: "50%",
              border: "none",
              background: "var(--gold-bright, #EFE6D6)",
              color: "var(--surface-ink, #1A130D)",
              cursor: "pointer",
              display: "grid",
              placeItems: "center",
              boxShadow: "0 4px 24px rgba(0,0,0,0.3)",
            }}
          >
            {narration.loading
              ? <span style={{ animation: "oraSpin 1s linear infinite", display: "grid", placeItems: "center" }}><LucideIcon name="loader" size={26} /></span>
              : <LucideIcon name={playing ? "pause" : "play"} size={28} />}
          </button>

          {/* Next */}
          <button
            onClick={() => narration.next()}
            disabled={index >= count - 1}
            aria-label="Next"
            style={{
              width: 44, height: 44, borderRadius: "50%", border: "none",
              background: "transparent", cursor: index >= count - 1 ? "default" : "pointer",
              color: index >= count - 1 ? "rgba(239,230,214,0.15)" : "rgba(239,230,214,0.6)",
              display: "grid", placeItems: "center",
            }}
          >
            <LucideIcon name="skip-forward" size={22} />
          </button>
        </div>

        {/* Stop button below controls */}
        <div style={{ display: "flex", justifyContent: "center", marginTop: 20 }}>
          <button
            onClick={() => { narration.stop(); onCollapse(); }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "10px 22px",
              borderRadius: 999,
              border: "1px solid rgba(239,230,214,0.12)",
              background: "rgba(239,230,214,0.06)",
              color: "rgba(239,230,214,0.5)",
              cursor: "pointer",
              fontFamily: "var(--font-display)",
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: ".02em",
            }}
          >
            <LucideIcon name="square" size={12} />
            Stop
          </button>
        </div>
      </div>
    </div>
  );
}
