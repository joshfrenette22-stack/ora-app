"use client";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import "./welcome.css";

/** Round marks for "step 2 of 3": the ones reached are red. */
export function Dots({ at, of, size, gap, label }: { at: number; of: number; size: number; gap: number; label: string }) {
  return (
    <span role="img" aria-label={label} style={{ display: "flex", gap, justifyContent: "center" }}>
      {Array.from({ length: of }, (_, i) => (
        <span key={i} style={{ width: size, height: size, borderRadius: "50%", ...(i < at ? { background: "var(--red)" } : { border: "1.5px solid var(--ink)" }) }} />
      ))}
    </span>
  );
}

/** While something of ours covers the page, the page behind takes no taps, no keys
 *  and is not read out. `mine` is our own part of the body, which stays live. */
export function useRestOfPageStill(mine: RefObject<HTMLElement | null>, still: boolean) {
  useEffect(() => {
    if (!still) return;
    const stilled: HTMLElement[] = [];
    for (const el of Array.from(document.body.children)) {
      if (!(el instanceof HTMLElement) || el.inert) continue;
      if (el.contains(mine.current) || el.tagName === "SCRIPT" || el.tagName === "NEXT-ROUTE-ANNOUNCER") continue;
      el.inert = true;
      stilled.push(el);
    }
    return () => { for (const el of stilled) el.inert = false; };
  }, [mine, still]);
}

/** Keeps Tab inside a note or sheet. */
export function keepTabInside(e: React.KeyboardEvent<HTMLElement>) {
  if (e.key !== "Tab") return;
  const stops = Array.from(e.currentTarget.querySelectorAll<HTMLElement>("button, a[href], input")).filter((el) => !el.hasAttribute("disabled"));
  if (!stops.length) return;
  const first = stops[0], last = stops[stops.length - 1];
  const at = document.activeElement;
  if (e.shiftKey && (at === first || at === e.currentTarget)) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
}

/** A framed page over the whole screen. What is in `foot` stays in reach while the
 *  rest scrolls inside the frame. Focus moves to the page when it opens. */
export function Framed({ label, children, foot, gap = 16, center = false, sized = false }: { label: string; children: ReactNode; foot: ReactNode; gap?: number; center?: boolean; /** Set in the size of words the reader chose. */ sized?: boolean }) {
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => { page.current?.focus(); }, []);
  return (
    <div className={sized ? "pw-framed pw-framed-sized fx" : "pw-framed fx"} role="dialog" aria-modal="true" aria-label={label}>
      <div className="pw-framed-out">
        <div className="pw-framed-in" tabIndex={-1} ref={page} onKeyDown={keepTabInside}>
          <div className="pw-framed-body" style={{ gap, ...(center ? { alignItems: "center", textAlign: "center" } : null) }}>{children}</div>
          <div className="pw-framed-foot">{foot}</div>
        </div>
      </div>
    </div>
  );
}
