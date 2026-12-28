"use client";
// Test branches only. Never merge: writes down what the player does, passage by passage.
import { useEffect, useState } from "react";
import { useNowPlaying } from "./NowPlayingProvider";
export function TestLog() {
  const { get } = useNowPlaying();
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    const q = new URLSearchParams(location.search);
    if (q.has("fault")) document.cookie = `oratest=${encodeURIComponent(q.get("fault")!)}; path=/; max-age=3600`;
    let last = "", t0 = 0;
    const t = setInterval(() => {
      const n = get().narration; if (!n) return;
      const now = `${n.status}${n.loading ? " loading" : ""} ${n.index + 1}/${n.count} ${n.current?.label ?? ""} (${n.current?.text.length ?? 0}ch)${(n as unknown as { notice?: string }).notice ? ` NOTICE ${(n as unknown as { notice?: string }).notice}` : ""}`;
      if (now === last) return;
      if (n.status !== "idle" && !t0) t0 = Date.now();
      last = now; const at = t0 ? ((Date.now() - t0) / 1000).toFixed(1) : "0";
      setLines((l) => [...l, `${at} ${now}`]);
    }, 200);
    return () => clearInterval(t);
  }, [get]);
  return <pre aria-label="Test log" style={{ position: "fixed", top: 0, right: 0, zIndex: 999, maxWidth: 420, maxHeight: "60vh", overflow: "auto", background: "#fff", color: "#000", fontSize: 10, margin: 0, padding: 4, whiteSpace: "pre-wrap" }}>{lines.join("\n")}</pre>;
}
