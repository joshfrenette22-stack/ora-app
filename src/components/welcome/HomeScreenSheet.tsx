"use client";
import { useEffect, useRef } from "react";
import { keepTabInside } from "./parts";

/* The sheet that offers a place on the home screen (design/boards/HomeScreen.html). */

/** True where the sheet's two steps are true and the app is not already on the home
 *  screen: an iPhone or iPad, in the browser. Elsewhere the Share button it speaks
 *  of is not there, so the sheet is not offered. */
export function canOfferHomeScreen(): boolean {
  try {
    const nav = navigator as Navigator & { standalone?: boolean };
    const installed = nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
    const apple = /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
    return apple && !installed;
  } catch {
    return false;
  }
}

/** The app's icon, drawn small: the red initial in a double rule. */
function AppIcon() {
  return (
    <div style={{ width: 64, height: 64, flexShrink: 0 }} aria-hidden="true">
      <div style={{ transform: "scale(0.2462)", transformOrigin: "top left" }}>
        <div style={{ position: "relative", width: 260, height: 260, borderRadius: 58, background: "#FAF6EA", overflow: "hidden", display: "grid", placeItems: "center", boxShadow: "0 0 0 1px rgba(0,0,0,.14)" }}>
          <span style={{ position: "absolute", inset: 16, border: "2px solid #1C1815", borderRadius: 28 }} />
          <span style={{ position: "absolute", inset: 23, border: "1px solid #1C1815", borderRadius: 22 }} />
          <span style={{ fontFamily: "var(--font-initial)", fontSize: 150, lineHeight: 1, color: "#A51D17", marginTop: -34 }}>P</span>
        </div>
      </div>
    </div>
  );
}

export function HomeScreenSheet({ onClose }: { onClose: () => void }) {
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => { sheet.current?.focus(); }, []);
  const num: React.CSSProperties = { fontFamily: "var(--font-initial)", fontSize: 21 };
  return (
    <>
      {/* The page behind shows faintly, as on the board. */}
      <div className="pw-veil" style={{ background: "color-mix(in srgb, var(--paper) 72%, transparent)" }} onClick={onClose} />
      <div ref={sheet} className="pw-sheet" role="dialog" aria-modal="true" aria-label="Keep Prayer Warrior on your home screen" tabIndex={-1}
        onKeyDown={(e) => { if (e.key === "Escape") onClose(); else keepTabInside(e); }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <AppIcon />
          <div>
            <h2 className="h2">Add Prayer Warrior to your home screen</h2>
            <p style={{ lineHeight: 1.3 }}>It opens with no signal.</p>
          </div>
        </div>
        <div className="vr">
          <span className="red" style={num}>1</span><span>Tap the Share button below.</span>
          <span className="red" style={num}>2</span><span>Choose <span className="sc" style={{ fontWeight: 600 }}>Add to Home Screen</span>.</span>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button className="btn btn2" style={{ flex: 1 }} onClick={onClose}>Not now</button>
          <button className="btn" style={{ flex: 1 }} onClick={onClose}>Done</button>
        </div>
      </div>
    </>
  );
}
