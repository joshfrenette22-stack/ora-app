import { headers } from "next/headers";
// For checking at phone width only; never merged.
export default async function Narrow({ searchParams }: { searchParams: Promise<{ p?: string; w?: string }> }) {
  await headers();
  const { p = "/", w = "390" } = await searchParams;
  return <iframe title="phone" src={p.startsWith("/") ? p : "/"} style={{ position: "fixed", top: 0, left: 0, width: Number(w), height: "100vh", border: 0, zoom: "calc(1 / var(--text-zoom, 1))", zIndex: 9999, background: "#fff" }} />;
}
