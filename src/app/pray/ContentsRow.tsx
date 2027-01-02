"use client";

import Link from "next/link";

/* A line of the contents (design/boards/Pray.html): the name, a dotted leader, a detail.
   Like Row in components/Missal, with the rules of design/boards/Sizes.html worked out
   for the narrowest phone: the name never breaks, the detail wraps between its words,
   and a detail with no room left goes under the leader. A name too long for the page
   it is drawn on takes a second line between its words. */

const NAME: React.CSSProperties = { fontSize: 21, fontWeight: 500, lineHeight: 1.2, whiteSpace: "normal", wordBreak: "normal", overflowWrap: "normal" };
const LONG_NAME: React.CSSProperties = { ...NAME, maxWidth: 230 };
const DETAIL: React.CSSProperties = {
  fontStyle: "italic", fontSize: 16.5, flex: "1000 1 6.5em", maxWidth: "max-content", marginLeft: "auto",
  wordBreak: "normal", overflowWrap: "normal",
};
const ROW: React.CSSProperties = { flexWrap: "wrap", paddingBottom: 4 };

export function ContentsRow({ name, mark, detail, href, onClick }: { name: string; /** Letters of the name to show in red: what was searched for. */ mark?: string; detail: string; href?: string; onClick?: () => void }) {
  const at = mark ? name.toLowerCase().indexOf(mark) : -1;
  const inner = (
    <>
      <span style={name.length > 26 ? LONG_NAME : NAME}>{at < 0 ? name : <>{name.slice(0, at)}<span className="red">{name.slice(at, at + mark!.length)}</span>{name.slice(at + mark!.length)}</>}</span>
      <span className="lead" aria-hidden="true" />
      <span className="soft" style={DETAIL}>{detail}</span>
    </>
  );
  if (href) return <Link className="row" href={href} onClick={onClick} style={ROW}>{inner}</Link>;
  return <button type="button" className="row" onClick={onClick} style={{ ...ROW, width: "100%", background: "none", border: 0, textAlign: "left", font: "inherit", flexShrink: 0 }}>{inner}</button>;
}
