"use client";

import { createContext, useContext, useCallback, useRef, useState, useEffect, type ReactNode } from "react";
import type { Narration } from "./PrayerPlayer";
import type { IllustrationKey } from "@/lib/illustrations";
import type { Mood } from "@/lib/moods";

interface NowPlaying {
  narration: Narration | null;
  title: string;
  dark: boolean;
  illustration?: IllustrationKey;
  /** The music that goes with it. */
  mood?: Mood;
}

interface NowPlayingMeta { title: string; dark: boolean; illustration?: IllustrationKey; mood?: Mood }

interface NowPlayingCtx {
  /** Store a getter that returns the LIVE narration (avoids snapshot staleness). */
  register: (getter: () => Narration, title: string, dark?: boolean, illustration?: IllustrationKey, mood?: Mood) => void;
  unregister: (getter: () => Narration) => void;
  /** Say that what is read began, stopped or moved on. */
  changed: (getter: () => Narration) => void;
  /** Read current live narration + metadata. */
  get: () => NowPlaying;
  /** Subscribe to register, unregister and changed. */
  subscribe: (l: () => void) => () => void;
}

const Ctx = createContext<NowPlayingCtx>({
  register: () => {},
  unregister: () => {},
  changed: () => {},
  get: () => ({ narration: null, title: "", dark: false }),
  subscribe: () => () => {},
});

export function NowPlayingProvider({ children }: { children: ReactNode }) {
  const getterRef = useRef<(() => Narration) | null>(null);
  const metaRef = useRef<NowPlayingMeta>({ title: "", dark: false });
  const listenersRef = useRef(new Set<() => void>());

  const notify = useCallback(() => { listenersRef.current.forEach((l) => l()); }, []);

  const register = useCallback((getter: () => Narration, title: string, dark = false, illustration?: IllustrationKey, mood?: Mood) => {
    getterRef.current = getter;
    metaRef.current = { title, dark, illustration, mood };
    notify();
  }, [notify]);

  const unregister = useCallback((getter: () => Narration) => {
    if (getterRef.current === getter) {
      getterRef.current = null;
      notify();
    }
  }, [notify]);

  const changed = useCallback((getter: () => Narration) => {
    if (getterRef.current === getter) notify();
  }, [notify]);

  const get = useCallback((): NowPlaying => {
    const getter = getterRef.current;
    if (!getter) return { narration: null, title: "", dark: false };
    return { narration: getter(), ...metaRef.current };
  }, []);

  const subscribe = useCallback((l: () => void) => {
    listenersRef.current.add(l);
    return () => listenersRef.current.delete(l);
  }, []);

  return <Ctx.Provider value={{ register, unregister, changed, get, subscribe }}>{children}</Ctx.Provider>;
}

export function useNowPlaying() {
  return useContext(Ctx);
}

/**
 * Hook for the FloatingPlayer — re-renders on every animation frame while
 * audio is playing so the waveform tracks progress in real time.
 *
 * When idle it polls at a slower cadence (every 500 ms) so it can detect
 * when playback begins. When playing it polls every animation frame.
 *
 * A locked phone draws no frames, so the polling alone would never see a reading end
 * there, and the music would play on. Each start, stop and new part is told at once.
 */
export function useNowPlayingLive(): NowPlaying {
  const { get, subscribe } = useContext(Ctx);
  const [, bump] = useState(0);
  const [version, setVersion] = useState(0);

  // Re-render (and restart polling) when told of a change.
  useEffect(() => subscribe(() => setVersion((n) => n + 1)), [subscribe]);

  // Continuous polling — fast while playing, slow while idle, off when no
  // narration is registered at all (registration bumps `version` to restart).
  useEffect(() => {
    let active = true;
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    function tick() {
      if (!active) return;
      const np = get();
      if (!np.narration) return;
      const playing = np.narration.status !== "idle";
      bump((n) => n + 1);
      if (playing) {
        // Full-speed polling for waveform progress.
        raf = requestAnimationFrame(tick);
      } else {
        // Slow poll to detect when playback starts.
        timer = setTimeout(tick, 500);
      }
    }
    raf = requestAnimationFrame(tick);
    return () => {
      active = false;
      cancelAnimationFrame(raf);
      if (timer) clearTimeout(timer);
    };
  }, [get, version]);

  return get();
}
