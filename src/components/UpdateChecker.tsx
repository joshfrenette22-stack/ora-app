"use client";

import { useEffect, useState } from "react";
import { Notice, NOTICE_PLACE } from "./NoSignal";

// The build this client was served from.
const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID;
// Guards against a reload loop if a refresh somehow fails to pick up the new build.
const RELOAD_KEY = "pw-update-target";

// What's kept for no signal stays: the new version replaces it once it has its own.
function refresh(targetId: string) {
  try { sessionStorage.setItem(RELOAD_KEY, targetId); } catch { /* ignore */ }
  // A unique URL forces iOS to fetch the latest shell instead of the cache.
  const url = new URL(window.location.href);
  url.searchParams.set("_v", String(Date.now()));
  window.location.replace(url.toString());
}

/**
 * Detects when a newer version has been deployed and refreshes the app so the
 * user always gets the latest — no manual "Refresh app" needed. It checks when
 * the app is (re)opened and every few minutes, and refreshes only when nothing
 * is playing, so it never interrupts a prayer. While a refresh waits for a calmer
 * moment, a notice offers it by hand (design/boards/Notices.html).
 */
export function UpdateChecker() {
  // The build that is waiting to be loaded, while it waits.
  const [ready, setReady] = useState<string | null>(null);

  useEffect(() => {
    if (!BUILD_ID) return;
    let pending: string | null = null;
    let stopped = false;

    const isPlaying = () => {
      try {
        return "mediaSession" in navigator && navigator.mediaSession.playbackState === "playing";
      } catch {
        return false;
      }
    };

    const doReload = (targetId: string) => { setReady(null); refresh(targetId); };

    async function check() {
      if (stopped) return;
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { id?: string };
        const id = data?.id;
        if (!id || id === BUILD_ID) { pending = null; setReady(null); return; }
        // A newer version is live. Avoid looping if we've already tried it.
        let last: string | null = null;
        try { last = sessionStorage.getItem(RELOAD_KEY); } catch { /* ignore */ }
        // Already tried once without getting it: offered by hand, never in a loop.
        if (last === id) { setReady(id); return; }
        if (document.visibilityState === "visible" && !isPlaying()) doReload(id);
        else { pending = id; setReady(id); } // refresh at a calmer moment
      } catch {
        /* offline or transient — try again later */
      }
    }

    const onVisible = () => {
      if (document.hidden) return;
      if (pending && !isPlaying()) { doReload(pending); return; }
      check();
    };

    const initial = setTimeout(check, 4000);
    const interval = setInterval(check, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      stopped = true;
      clearTimeout(initial);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);

  if (!ready) return null;
  return (
    <div style={NOTICE_PLACE}>
      <Notice
        icon={
          <svg aria-hidden="true" width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
            <path d="M12 4v9M8 9.5l4 4 4-4M5 19.5h14" />
          </svg>
        }
        action={<button type="button" className="btn" style={{ minHeight: 44, fontSize: 13, padding: "0 12px" }} onClick={() => refresh(ready)}>Refresh</button>}
      >
        An update is ready.
      </Notice>
    </div>
  );
}
