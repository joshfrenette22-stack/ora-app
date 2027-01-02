"use client";

// The wave. Each stroke is the loudness of the voice at that instant, taken from the
// sound itself (lib/waveform.ts measures it, 30 times a second). The reader chooses how
// it is drawn (lib/waveStyle.ts): a recorder taking the voice down, a pen line, a level
// meter, or the first design, where the whole passage slides past a red line. Sound that
// can't be measured is drawn the same way, from the words being read.

import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useWaveStyle, waveOfWords, type WaveStyle } from "@/lib/waveStyle";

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

interface Inks { ink: string; red: string; edge: string }
function inksOf(el: Element): Inks {
  const s = getComputedStyle(el);
  return { ink: s.getPropertyValue("--ink").trim() || "#1C1815", red: s.getPropertyValue("--red").trim() || "#A51D17", edge: s.getPropertyValue("--edge").trim() || "#CBBFA6" };
}

function stroke(c: CanvasRenderingContext2D, x: number, level: number, h: number) {
  const tall = Math.max(2, Math.round(Math.min(1, level) * (h - 2)));
  c.fillRect(Math.round(x), Math.round((h - tall) / 2), STROKE, tall);
}

/** A stroke round at both ends, standing on the middle of a band `h` tall. */
function pill(c: CanvasRenderingContext2D, x: number, level: number, h: number, wide: number) {
  const tall = Math.max(wide, Math.min(1, level) * (h - 2)), top = (h - tall) / 2;
  c.beginPath();
  if (typeof c.roundRect === "function") c.roundRect(x, top, wide, tall, wide / 2);
  else c.rect(x, top, wide, tall);
  c.fill();
}

/** The loudness at one instant, eased between the measures either side of it. Silence before the start. */
function levelAt(points: number[], at: number): number {
  if (at <= 0) return points[0] ?? 0;
  const i = Math.min(points.length - 1, Math.floor(at));
  const next = points[Math.min(points.length - 1, i + 1)];
  return points[i] + (next - points[i]) * (at - i);
}

function begin(canvas: HTMLCanvasElement): { c: CanvasRenderingContext2D; w: number; h: number } | null {
  const c = canvas.getContext("2d");
  if (!c) return null;
  const ratio = canvas.width / Math.max(1, canvas.clientWidth);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  c.setTransform(ratio, 0, 0, ratio, 0, 0);
  c.clearRect(0, 0, w, h);
  return { c, w, h };
}

/** The faint points ahead of the line: the part not yet spoken. */
function ahead(c: CanvasRenderingContext2D, from: number, w: number, h: number, inks: Inks) {
  c.fillStyle = inks.edge;
  for (let x = from + 8; x < w - 1; x += 6) c.fillRect(x, h / 2 - 0.75, 1.5, 1.5);
}

/** Recorder: the voice rises at the red line, and what has been said slides away to the left. */
function drawRecorder(canvas: HTMLCanvasElement, points: number[], frac: number, inks: Inks) {
  const a = begin(canvas);
  if (!a) return;
  const { c, w, h } = a;
  const line = Math.round(w * 0.82), pitch = 4.5, wide = 2.5;
  // Two measures to a stroke: fifteen strokes a second, the pace of a recorder's wave.
  const here = Math.max(0, Math.min(1, frac)) * points.length, at = here / 2, now = Math.floor(at);
  ahead(c, line, w, h, inks);
  c.fillStyle = inks.ink;
  for (let k = Math.max(0, now - Math.ceil(line / pitch) - 1); k < now; k++) {
    const x = line - (at - k) * pitch;
    // The oldest strokes fade out at the left edge.
    c.globalAlpha = Math.max(0, Math.min(1, (x + pitch) / 22));
    pill(c, x, Math.max(points[k * 2] ?? 0, points[k * 2 + 1] ?? 0), h, wide);
  }
  c.globalAlpha = 1;
  c.fillStyle = inks.red;
  pill(c, line - 2, levelAt(points, here), h, 3.5);
}

/** Pen line: one unbroken line of ink, and a red pen point that swells with the voice. */
function drawPen(canvas: HTMLCanvasElement, points: number[], frac: number, inks: Inks) {
  const a = begin(canvas);
  if (!a) return;
  const { c, w, h } = a;
  const line = Math.round(w * 0.82), mid = h / 2, perPx = 30 / 62; // measures to a pixel: 62 px a second
  const here = Math.max(0, Math.min(1, frac)) * points.length;
  ahead(c, line, w, h, inks);
  const half = (x: number) => Math.max(0.6, levelAt(points, here - (line - x) * perPx) * (h / 2 - 1));
  c.beginPath();
  c.moveTo(0, mid - half(0));
  for (let x = 1.5; x <= line; x += 1.5) c.lineTo(x, mid - half(x));
  for (let x = line; x >= 0; x -= 1.5) c.lineTo(x, mid + half(x));
  c.closePath();
  c.fillStyle = inks.ink;
  c.fill();
  // The oldest of the line fades out at the left edge.
  c.globalCompositeOperation = "destination-out";
  const fade = c.createLinearGradient(0, 0, 26, 0);
  fade.addColorStop(0, "rgba(0,0,0,1)");
  fade.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = fade;
  c.fillRect(0, 0, 26, h);
  c.globalCompositeOperation = "source-over";
  c.fillStyle = inks.red;
  c.beginPath();
  c.arc(line, mid, 2.5 + levelAt(points, here) * Math.min(5, h / 6), 0, Math.PI * 2);
  c.fill();
}

/** Meter: nothing slides. Strokes in the middle rise and fall with the voice, and a red rule shows how far it has read. */
function drawMeter(canvas: HTMLCanvasElement, points: number[], frac: number, inks: Inks) {
  const a = begin(canvas);
  if (!a) return;
  const { c, w, h } = a;
  const part = Math.max(0, Math.min(1, frac)), here = part * points.length;
  const pitch = 7, wide = 3, count = Math.max(5, Math.min(31, Math.floor(w / 9) | 1)), start = (w - count * pitch + (pitch - wide)) / 2, room = h - 5;
  for (let i = 0; i < count; i++) {
    const d = Math.abs(i - (count - 1) / 2) / ((count - 1) / 2);
    // Each stroke hears the voice a moment after the one nearer the middle, so a swell spreads outward.
    const level = levelAt(points, here - d * 3.6) * (1 - 0.55 * d * d) * (0.82 + 0.18 * Math.sin(i * 12.9898 + here * 0.3));
    c.fillStyle = d < 0.12 ? inks.red : inks.ink;
    pill(c, start + i * pitch, level, room + 2, wide);
  }
  c.fillStyle = inks.edge;
  c.fillRect(0, h - 2, w, 2);
  c.fillStyle = inks.red;
  c.fillRect(0, h - 2, w * part, 2);
}

const DRAW: Record<WaveStyle, (canvas: HTMLCanvasElement, points: number[], frac: number, inks: Inks) => void> = {
  recorder: drawRecorder, pen: drawPen, meter: drawMeter, classic: drawSliding,
};

/** Classic: the strokes as they slide, the one being said standing on the red line. */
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
  /** The words being read: what is drawn from when there is no envelope. */
  text?: string;
  /** How far through the passage, 0 to 1, read fresh. */
  getPlayFrac: () => number;
  playing: boolean;
  /** Waiting for the sound: beads fill instead. */
  loading: boolean;
  height?: number;
  /** Draw it this way, whatever the reader chose (the samples in Settings). */
  style?: WaveStyle;
}

/**
 * Playing: the wave moves with the voice, in the way the reader chose. Paused: it holds
 * still where the voice stopped. Preparing: beads fill. With neither a measured sound nor
 * the words, a plain red rule fills from the left.
 */
export function VoiceWave({ envelope: measured, text, getPlayFrac, playing, loading, height = 48, style }: VoiceWaveProps) {
  const reduce = useReducedMotion();
  const chosen = useWaveStyle();
  const drawAs = DRAW[style ?? chosen];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fracRef = useRef(getPlayFrac);
  useEffect(() => { fracRef.current = getPlayFrac; });

  const envelope = useMemo(() => measured ?? (text ? waveOfWords(text) : null), [measured, text]);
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
      (reduce ? drawStill : drawAs)(canvas, envelope, fracRef.current(), inks);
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
  }, [drawn, envelope, playing, reduce, drawAs]);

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
