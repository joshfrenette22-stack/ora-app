"use client";

import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Ic } from "./Missal";
import { localDateISO } from "@/lib/clientDate";
import { keepWeekAhead, listenForKept } from "@/lib/noSignal";
import { sendWaitingPrayers } from "@/lib/prayers";

/** The crossed-out signal mark of the notices (design/boards/Notices.html). */
export function NoSignalIcon({ size = 20 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
      <path d="M3 3l18 18M5 12.5a10 10 0 013-2M19 12.5a10 10 0 00-5.5-3M8.5 16a5 5 0 017 0M12 19.5h.01" />
    </svg>
  );
}

/** A one-line notice in a ruled frame: black for news, red for trouble. */
export function Notice({ icon, red = false, children, action, style }: { icon: ReactNode; red?: boolean; children: ReactNode; action?: ReactNode; style?: CSSProperties }) {
  return (
    <div role="status" style={{
      display: "flex", gap: 10, alignItems: "center", minHeight: 56, padding: action ? "8px 8px 8px 12px" : "8px 12px",
      border: `1px solid var(${red ? "--red" : "--ink"})`, color: red ? "var(--red)" : "var(--ink)", background: "var(--paper)", ...style,
    }}>
      {icon}
      <span style={{ flex: 1, lineHeight: 1.25, fontStyle: red ? "italic" : undefined }}>{children}</span>
      {action}
    </div>
  );
}

/** The words of the no-signal notice, as the boards have them. */
const NO_SIGNAL = "No signal. Every prayer is still in the book.";

const SAID = "pw-no-signal-said";

/** The no-signal notice set in a page of its own accord. It takes the place of the
 *  passing one, so the same words are never shown twice. */
export function NoSignalNotice() {
  useEffect(() => { window.dispatchEvent(new Event(SAID)); }, []);
  return <div data-no-signal><Notice red icon={<NoSignalIcon />}>{NO_SIGNAL}</Notice></div>;
}

/** Where a notice sits when it belongs to no page: under the running head, clear of
 *  the side contents on a computer. */
export const NOTICE_PLACE: CSSProperties = {
  position: "fixed", zIndex: 70, top: "calc(76px + env(safe-area-inset-top, 0px))", right: 12,
  left: "clamp(12px, calc((100vw - 768px) * 9999), 268px)", maxWidth: 560,
};

/**
 * Gets the phone ready for no signal: keeps the prayers and the week ahead each time
 * the app is opened, and counts the prayers said while there was none. When the signal
 * goes it says so for a few seconds, then steps aside.
 */
export function NoSignal() {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const say = () => {
      // A page that already says it in its own words (Today, when the day can't load) is enough.
      if (document.querySelector("[data-no-signal]")) return;
      setGone(true);
      clearTimeout(timer);
      timer = setTimeout(() => setGone(false), 7000);
    };
    const back = () => { clearTimeout(timer); setGone(false); };
    // Opened with no signal: said once, after the first page is drawn.
    if (!navigator.onLine) timer = setTimeout(say, 600);
    window.addEventListener("offline", say);
    window.addEventListener("online", back);
    window.addEventListener(SAID, back);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("offline", say);
      window.removeEventListener("online", back);
      window.removeEventListener(SAID, back);
    };
  }, []);

  useEffect(() => {
    const send = () => void sendWaitingPrayers();
    send();
    window.addEventListener("online", send);

    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") {
      return () => window.removeEventListener("online", send);
    }
    const keep = () => { if (!document.hidden && navigator.onLine) keepWeekAhead(localDateISO()).catch(() => {}); };
    const stopListening = listenForKept();
    // Once the page being opened has what it needs.
    const later = setTimeout(keep, 4000);
    document.addEventListener("visibilitychange", keep);
    return () => {
      window.removeEventListener("online", send);
      document.removeEventListener("visibilitychange", keep);
      clearTimeout(later);
      stopListening();
    };
  }, []);

  if (!gone) return null;
  return (
    <div style={NOTICE_PLACE}>
      <Notice red icon={<NoSignalIcon />} action={<button type="button" className="ib" aria-label="Close this notice" onClick={() => setGone(false)}><Ic name="x" size={18} /></button>}>
        {NO_SIGNAL}
      </Notice>
    </div>
  );
}
