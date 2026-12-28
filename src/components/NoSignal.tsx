"use client";

import { useEffect } from "react";
import { localDateISO } from "@/lib/clientDate";
import { keepWeekAhead, listenForKept } from "@/lib/noSignal";
import { sendWaitingPrayers } from "@/lib/prayers";

/**
 * Gets the phone ready for no signal: keeps the prayers and the week ahead each time
 * the app is opened, and counts the prayers said while there was none. Renders nothing.
 */
export function NoSignal() {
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

  return null;
}
