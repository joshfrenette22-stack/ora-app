// Test copy only: is a response as big as the longest passage's sound let through whole?
import { type NextRequest } from "next/server";
export const dynamic = "force-dynamic";
export async function GET(request: NextRequest) {
  if (request.nextUrl.searchParams.has("page")) {
    return new Response(`<!doctype html><p id=o>asking</p><script>
(async()=>{const out=[];for(const u of ["/api/big?n=1","/api/big?n=1"]){const r=await fetch(u);const b=await r.arrayBuffer();out.push(r.status+" "+b.byteLength+" "+r.headers.get("x-vercel-cache"))}o.textContent="GOT "+out.join(" | ")})().catch(e=>o.textContent="GOT "+e)
</script>`, { headers: { "Content-Type": "text/html" } });
  }
  return new Response(new Uint8Array(8_000_000).fill(7), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" } });
}
