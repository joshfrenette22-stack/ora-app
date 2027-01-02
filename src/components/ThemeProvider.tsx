"use client";
import { createContext, useContext, useState, useEffect, type ReactNode } from "react";

/** How much bigger than usual the pages are drawn (globals.css, --text-zoom). */
export const TEXT_SIZES = [1, 1.15, 1.3, 1.5] as const;
export type TextSize = (typeof TEXT_SIZES)[number];

type ThemeContextType = {
  night: boolean;
  setNight: (v: boolean) => void;
  textSize: TextSize;
  setTextSize: (v: TextSize) => void;
};

const ThemeContext = createContext<ThemeContextType>({ night: false, setNight: () => {}, textSize: 1, setTextSize: () => {} });

export function useTheme() {
  return useContext(ThemeContext);
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [night, setNight] = useState(false);
  const [textSize, setTextSize] = useState<TextSize>(1);

  useEffect(() => {
    // Read the saved preferences on the client after mount; doing this in initial
    // state would break SSR (localStorage is unavailable on the server).
    /* eslint-disable react-hooks/set-state-in-effect */
    if (localStorage.getItem("ora-night") === "true") setNight(true);
    const size = TEXT_SIZES.find((v) => String(v) === localStorage.getItem("ora-text-size"));
    if (size) setTextSize(size);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    localStorage.setItem("ora-night", String(night));
    document.documentElement.classList.toggle("ora-night", night);
  }, [night]);

  useEffect(() => {
    localStorage.setItem("ora-text-size", String(textSize));
    document.documentElement.style.setProperty("--text-zoom", String(textSize));
  }, [textSize]);

  return (
    <ThemeContext.Provider value={{ night, setNight, textSize, setTextSize }}>
      {/* The page's own colour (--paper), for the strip behind the phone's clock. */}
      <meta name="theme-color" content={night ? "#15120F" : "#FAF6EA"} />
      {children}
    </ThemeContext.Provider>
  );
}
