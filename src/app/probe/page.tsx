"use client";
// Test branch only. Never merge: shows how /api/tts answers a phone's requests.
import { useState } from "react";
import { hourPartSpeech, readingSpeech } from "@/lib/narration";
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, "0")).join(" ");
function frames(b: Uint8Array) {
  const out: string[] = []; let p = 0, n = 0, junk = 0;
  while (p + 4 < b.length) {
    if (b[p] === 0xff && (b[p + 1] & 0xe0) === 0xe0) {
      const v = (b[p + 1] >> 3) & 3, br = b[p + 2] >> 4, sr = (b[p + 2] >> 2) & 3, pad = (b[p + 2] >> 1) & 1;
      const kb = (v === 3 ? [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320] : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160])[br];
      const hz = ({ 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] } as Record<number, number[]>)[v]?.[sr];
      if (kb && hz) {
        const size = Math.floor(((v === 3 ? 144 : 72) * kb * 1000) / hz) + pad;
        const text = String.fromCharCode(...b.slice(p, p + 60)); const tag = /Xing|Info|VBRI/.exec(text)?.[0];
        if (n < 2 || tag) out.push(`#${n}@${p} v${v} ${kb}k ${hz} ${size}b ${tag ?? ""}`);
        n++; p += size; continue;
      }
    }
    junk++; p++;
  }
  return `${n} frames, junk ${junk}; ${out.slice(0, 8).join(" | ")}`;
}
export default function Probe() {
  const [log, setLog] = useState<string[]>([]);
  const add = (s: string) => setLog((l) => [...l, s]);
  async function go() {
    const q = new URLSearchParams(location.search), date = q.get("date") ?? "2026-12-28", hour = q.get("hour");
    const at = (q.get("i") ?? "0,1").split(",").map(Number);
    let texts: string[];
    if (hour) texts = (await (await fetch(`/api/hours?date=${date}&hour=${hour}`)).json()).parts.map(hourPartSpeech);
    else { const r = await (await fetch(`/api/readings?date=${date}`)).json(); texts = ["first", "psalm", "second", "gospel"].filter((k) => r[k]).map((k) => readingSpeech(k as "first", r[k])); }
    for (const i of at) {
      const u = `/api/tts?${new URLSearchParams({ text: texts[i], rate: "1", voice: "en-US-Neural2-D" })}`;
      for (const range of (q.has("once") ? [""] : ["bytes=0-1", "", "", "bytes=0-1", "bytes=5000-5999"])) {
        const t = performance.now();
        const r = await fetch(u, { cache: "no-store", headers: range ? { Range: range } : {} });
        const b = new Uint8Array(await r.arrayBuffer());
        const h = ["x-vercel-cache", "accept-ranges", "content-range", "content-length", "content-type", "age", "etag"].map((k) => `${k}=${r.headers.get(k)}`).join(" ");
        add(`[${i}] ${texts[i].length}ch ${range || "whole"} -> ${r.status} ${b.length}b ${Math.round(performance.now() - t)}ms ${h}`);
        if (!range) {
          const a = await new OfflineAudioContext(1, 1, 24000).decodeAudioData(b.slice().buffer), c = a.getChannelData(0);
          let x = 0, y = c.length - 1; while (x < y && Math.abs(c[x]) < 0.01) x++; while (y > x && Math.abs(c[y]) < 0.01) y--;
          add(`    ${a.duration.toFixed(2)}s, quiet at start ${(x / 24000).toFixed(2)}s, at end ${((c.length - y) / 24000).toFixed(2)}s`);
        }
        if (!range) add(`    ${hex(b.slice(0, 8))} ${frames(b)}`);
      }
    }
    add("done");
  }
  return <main style={{ padding: 16 }}><button onClick={go}>Run probe</button><pre style={{ whiteSpace: "pre-wrap", fontSize: 12 }}>{log.join("\n")}</pre></main>;
}
