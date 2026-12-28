"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { rosarySlide, hasSlides, ROSARY_SLIDES } from "@/data/rosarySlides";

interface RosarySlideProps {
  set: string;
  mysteryIdx: number;
  bead: number;
}

function getAltText(set: string, mysteryIdx: number, bead: number): string {
  if (!hasSlides(set)) return "";
  const mystery = ROSARY_SLIDES[set].mysteries[mysteryIdx];
  if (!mystery) return "";
  if (bead === 0) return mystery.name;
  if (bead >= 1 && bead <= 10) return `${mystery.name}, Hail Mary ${bead}`;
  return `${mystery.name}, ${mystery.fruit}`;
}

function getNextSrc(set: string, mysteryIdx: number, bead: number): string | null {
  const nextBead = bead + 1;
  if (nextBead <= 12) return rosarySlide(set, mysteryIdx, nextBead);
  const nextMystery = mysteryIdx + 1;
  if (nextMystery < 5) return rosarySlide(set, nextMystery, 0);
  return null;
}

export function RosarySlide({ set, mysteryIdx, bead }: RosarySlideProps) {
  const src = rosarySlide(set, mysteryIdx, bead);
  const [prev, setPrev] = useState<string | null>(null);
  const [current, setCurrent] = useState<string | null>(src);
  const [fadeIn, setFadeIn] = useState(true);
  // Hide the framed card if the slide fails to load (offline) — an empty frame
  // or the browser's broken-image glyph would be worse than no card.
  const [failed, setFailed] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFailed(false);
  }, [current]);

  useEffect(() => {
    if (src === current) return;

    if (timeoutRef.current) clearTimeout(timeoutRef.current);

    if (prefersReducedMotion) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCurrent(src);
      setPrev(null);
      return;
    }

    setPrev(current);
    setCurrent(src);
    setFadeIn(false);

    // Trigger the fade-in on next frame
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setFadeIn(true));
    });

    // Clear the previous layer after the transition
    timeoutRef.current = setTimeout(() => setPrev(null), 550);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, prefersReducedMotion]);

  // Preload the next slide
  const nextSrc = getNextSrc(set, mysteryIdx, bead);
  useEffect(() => {
    if (!nextSrc) return;
    const img = new window.Image();
    img.src = nextSrc;
  }, [nextSrc]);

  if (!current || failed) return null;

  const alt = getAltText(set, mysteryIdx, bead);

  return (
    <div
      style={{
        position: "relative",
        // Never so tall that the prayer and its button leave the screen.
        width: "min(100%, 400px, 32vh)",
        zoom: "calc(1 / var(--text-zoom, 1))", // bigger text leaves the picture as it is
        margin: "0 auto",
        aspectRatio: "4 / 3",
        borderRadius: 16,
        overflow: "hidden",
        boxShadow: "var(--shadow-md)",
        flexShrink: 0,
      }}
    >
      {/* Previous image — fading out */}
      {prev && (
        <Image
          src={prev}
          alt=""
          fill
          sizes="(max-width: 768px) 90vw, 400px"
          style={{
            objectFit: "cover",
            opacity: 0,
            transition: "opacity 500ms var(--ease-sacred)",
          }}
          aria-hidden
          draggable={false}
        />
      )}

      {/* Current image — fading in */}
      <Image
        src={current}
        alt={alt}
        fill
        sizes="(max-width: 768px) 90vw, 400px"
        style={{
          objectFit: "cover",
          opacity: prefersReducedMotion ? 1 : fadeIn ? 1 : 0,
          transition: prefersReducedMotion ? "none" : "opacity 500ms var(--ease-sacred)",
        }}
        draggable={false}
        onError={() => setFailed(true)}
      />
    </div>
  );
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReduced(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);
  return reduced;
}
