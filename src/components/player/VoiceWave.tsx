"use client";

// The wave (design/boards/Wave.html). Each stroke is the loudness of the voice at that
// instant, taken from the sound itself (lib/waveform.ts measures it, 30 times a second).
// It slides past a red line, and what has been read turns red.

import { useEffect, useRef, useSyncExternalStore } from "react";

/** The red line stands about a third of the way along, as on the boards. */
const LINE_AT = 0.34;
const STROKE = 2; // px wide
const PITCH = 4; // px from one stroke to the next

const QUERY = "(prefers-reduced-motion: reduce)";
function watchMotion(changed: () => void) {
  const mq = window.matchMedia?.(QUERY);
  mq?.addEventListener?.("change", changed);
  return () => mq?.removeEventListener?.("change", changed);
}

/** True when the phone asks for less motion. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(watchMotion, () => !!window.matchMedia?.(QUERY).matches, () => false);
}

interface Inks { ink: string; red: string }
function inksOf(el: Element): Inks {
  const s = getComputedStyle(el);
  return { ink: s.getPropertyValue("--ink").trim() || "#1C1815", red: s.getPropertyValue("--red").trim() || "#A51D17" };
}

function stroke(c: CanvasRenderingContext2D, x: number, level: number, h: number) {
  const tall = Math.max(2, Math.round(Math.min(1, level) * (h - 2)));
  c.fillRect(Math.round(x), Math.round((h - tall) / 2), STROKE, tall);
}

/** The strokes as they slide: the one being said stands on the red line. */
function drawSliding(canvas: HTMLCanvasElement, points: number[], frac: number, inks: Inks) {
  const c = canvas.getContext("2d");
  if (!c) return;
  const ratio = canvas.width / Math.max(1, canvas.clientWidth);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, h);
  const line = Math.round(w * LINE_AT);
  const at = Math.max(0, Math.min(1, frac)) * points.length;
  const first = Math.max(0, Math.floor(at - line / PITCH) - 1);
  const last = Math.min(points.length - 1, Math.ceil(at + (w - line) / PITCH) + 1);
  for (let i = first; i <= last; i++) {
    const x = line + (i - at) * PITCH;
    c.fillStyle = x < line ? inks.red : inks.ink;
    stroke(c, x, points[i], h);
  }
  c.fillStyle = inks.red;
  c.fillRect(line, 0, 1.5, h);
}

/** With motion turned down: the whole passage at once, held still. Only the colour moves on. */
function drawStill(canvas: HTMLCanvasElement, points: number[], frac: number, inks: Inks) {
  const c = canvas.getContext("2d");
  if (!c) return;
  const ratio = canvas.width / Math.max(1, canvas.clientWidth);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, h);
  const n = Math.max(1, Math.floor(w / PITCH));
  const each = points.length / n;
  for (let k = 0; k < n; k++) {
    let peak = 0;
    for (let i = Math.floor(k * each); i < Math.max(Math.floor(k * each) + 1, Math.floor((k + 1) * each)) && i < points.length; i++) {
      if (points[i] > peak) peak = points[i];
    }
    c.fillStyle = (k + 1) / n <= frac ? inks.red : inks.ink;
    stroke(c, k * PITCH, peak, h);
  }
}

export interface VoiceWaveProps {
  /** The loudness of the passage being read, or null when it isn't measured. */
  envelope: number[] | null;
  /** How far through the passage, 0 to 1, read fresh. */
  getPlayFrac: () => number;
  playing: boolean;
  /** Waiting for the sound: beads fill instead. */
  loading: boolean;
  height?: number;
}

/**
 * Playing: the strokes slide past the red line. Paused: they hold still where the voice
 * stopped. Preparing: beads fill. A passage the app doesn't measure (a long one, or one
 * read by the phone's own voice): a plain red rule fills from the left.
 */
export function VoiceWave({ envelope, getPlayFrac, playing, loading, height = 48 }: VoiceWaveProps) {
  const reduce = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fracRef = useRef(getPlayFrac);
  useEffect(() => { fracRef.current = getPlayFrac; });

  const drawn = !loading && !!envelope?.length;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!drawn || !canvas || !envelope) return;
    let inks = inksOf(canvas);
    let raf = 0, frames = 0;
    const fit = () => {
      const ratio = Math.min(3, window.devicePixelRatio || 1);
      const w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    };
    const draw = () => {
      // Night pages may be switched while it plays.
      if (frames++ % 30 === 0) inks = inksOf(canvas);
      (reduce ? drawStill : drawSliding)(canvas, envelope, fracRef.current(), inks);
    };
    const loop = () => { draw(); raf = requestAnimationFrame(loop); };
    fit();
    // With motion turned down nothing slides: the colour is moved on a few times a second.
    let timer: ReturnType<typeof setInterval> | undefined;
    if (playing && !reduce) raf = requestAnimationFrame(loop);
    else { draw(); if (playing) timer = setInterval(draw, 250); }
    const sized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => { fit(); frames = 0; draw(); });
    sized?.observe(canvas);
    return () => { cancelAnimationFrame(raf); if (timer) clearInterval(timer); sized?.disconnect(); };
  }, [drawn, envelope, playing, reduce]);

  if (loading) {
    return (
      <div role="img" aria-label="The voice is being made ready" style={{ display: "flex", gap: 8, height, alignItems: "center", minWidth: 0 }}>
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className="ldb" style={{ animationDelay: `${i * 0.2}s`, flexShrink: 0 }} />)}
      </div>
    );
  }

  if (!drawn) {
    // getPlayFrac reads the live place; this is redrawn whenever the player is.
    const frac = Math.max(0, Math.min(1, getPlayFrac()));
    return (
      <div role="img" aria-label="How far the voice has read" style={{ height, display: "flex", alignItems: "center", minWidth: 0 }}>
        <div style={{ flex: 1, height: 3, background: "var(--edge)" }}>
          <div style={{ width: `${(frac * 100).toFixed(1)}%`, height: 3, background: "var(--red)" }} />
        </div>
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label={playing ? "The sound of the voice, moving as it is read" : "The wave, paused"}
      style={{ display: "block", width: "100%", height, minWidth: 0 }}
    />
  );
}
