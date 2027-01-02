"use client";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { DEFAULT_VOICE, GOOGLE_DEFAULT_VOICE, isOfferedVoice } from "@/lib/voices";

type VoiceContextType = {
  voice: string;
  setVoice: (v: string) => void;
  /** Narration speed multiplier (1 = normal). */
  speed: number;
  setSpeed: (s: number) => void;
};

/** Set once a person picks a voice. Before it was kept, the default was saved as if it had been
 *  picked, so a saved Gabriel without it may be no choice at all and gives way to the default. */
const PICKED = "pw-voice-picked";

const VoiceContext = createContext<VoiceContextType>({ voice: DEFAULT_VOICE, setVoice: () => {}, speed: 1, setSpeed: () => {} });

export function useVoice() {
  return useContext(VoiceContext);
}

export function VoiceProvider({ children }: { children: ReactNode }) {
  const [voice, show] = useState(DEFAULT_VOICE);
  const [speed, setSpeed] = useState(1);

  useEffect(() => {
    const saved = localStorage.getItem("ora-voice");
    // A voice no longer offered gives way to the default.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved && isOfferedVoice(saved) && (saved !== GOOGLE_DEFAULT_VOICE || localStorage.getItem(PICKED))) show(saved);
    const savedRate = Number(localStorage.getItem("ora-rate"));
    if (savedRate >= 0.5 && savedRate <= 2) setSpeed(savedRate);
  }, []);

  function setVoice(next: string) {
    show(next);
    localStorage.setItem("ora-voice", next);
    localStorage.setItem(PICKED, "1");
  }

  useEffect(() => {
    localStorage.setItem("ora-rate", String(speed));
  }, [speed]);

  return <VoiceContext.Provider value={{ voice, setVoice, speed, setSpeed }}>{children}</VoiceContext.Provider>;
}
