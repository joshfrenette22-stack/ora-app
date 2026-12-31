import Link from "next/link";
import { Plate } from "@/components/Missal";

/** A page that isn't in the book (design/boards/NotFound.html). */
export default function NotFound() {
  return (
    <div className="fx" style={{ minHeight: "100%", display: "flex", flexDirection: "column", padding: 16, maxWidth: 560, margin: "0 auto" }}>
      <div style={{ flex: 1, border: "1px solid var(--ink)", padding: 4, display: "flex" }}>
        <div style={{ flex: 1, border: "1px solid var(--ink)", padding: 22, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 12 }}>
          <Plate name="altar" frame={false} width={150} height={240} />
          <div className="caps red">Page 404</div>
          <h1 className="h1">This page is not in the book</h1>
          <p>The page you were looking for doesn’t exist or has moved.</p>
          <span style={{ flex: 1 }} />
          <Link className="btn" href="/" style={{ width: "100%" }}>Return to Today</Link>
          <Link className="btn btn2" href="/pray" style={{ width: "100%" }}>Open the contents</Link>
        </div>
      </div>
    </div>
  );
}
