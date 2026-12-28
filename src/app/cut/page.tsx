"use client";
import { useEffect, useState } from "react";

// Test branch only: cuts and restores the pretend signal.
export default function CutPage() {
  const [state, setState] = useState("");
  const look = async () => {
    const names = await caches.keys();
    const counts = await Promise.all(names.map(async (n) => `${n}: ${(await (await caches.open(n)).keys()).length}`));
    const reg = await navigator.serviceWorker.getRegistration();
    setState(`${(await caches.match("/__cut")) ? "CUT" : "signal"} || ${counts.join(" | ")} || controlled: ${!!navigator.serviceWorker.controller} || ${reg?.active?.scriptURL ?? "no worker"} || through ${localStorage.getItem("ora-kept-through")}`);
  };
  useEffect(() => { void look(); }, []);
  return (
    <div style={{ padding: 40, display: "grid", gap: 20 }}>
      <button onClick={async () => { await (await caches.open((await caches.keys())[0])).put("/__cut", new Response("cut")); await look(); }}>Cut the signal</button>
      <button onClick={async () => { await (await caches.open((await caches.keys())[0])).delete("/__cut"); await look(); }}>Bring it back</button>
      <button onClick={look}>Look again</button>
      <pre style={{ whiteSpace: "pre-wrap" }}>{state}</pre>
    </div>
  );
}
