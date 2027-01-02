"use client";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { plateOf, type BookPlate, type PlateKey } from "@/lib/plates";

/* The missal's shared parts. The look of each is in src/app/missal.css and is drawn on
   design/boards/System.html. Pages are made from these and from the classes there. */

const PATHS = {
  search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></>,
  sliders: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  gear: <><path d="M9.90 5.22L10.13 2.79L13.87 2.79L14.10 5.22L15.31 5.72L17.19 4.17L19.83 6.81L18.28 8.69L18.78 9.90L21.21 10.13L21.21 13.87L18.78 14.10L18.28 15.31L19.83 17.19L17.19 19.83L15.31 18.28L14.10 18.78L13.87 21.21L10.13 21.21L9.90 18.78L8.69 18.28L6.81 19.83L4.17 17.19L5.72 15.31L5.22 14.10L2.79 13.87L2.79 10.13L5.22 9.90L5.72 8.69L4.17 6.81L6.81 4.17L8.69 5.72z" /><circle cx="12" cy="12" r="3" /></>,
  note: <><path d="M9 18V5.5l10-2V16" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></>,
  back: <path d="M14.5 5l-7 7 7 7" />,
  fwd: <path d="M9.5 5l7 7-7 7" />,
  up: <path d="M5 14.5l7-7 7 7" />,
  down: <path d="M5 9.5l7 7 7-7" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></>,
  cross: <path d="M12 2.5v19M6.5 8.5h11" />,
  book: <path d="M12 6.5c-2-1.4-4.6-2-8-2v13c3.4 0 6 .6 8 2 2-1.4 4.6-2 8-2v-13c-3.4 0-6 .6-8 2zM12 6.5v13" />,
  bible: <><path d="M6 3.5h13v14H6.8a2 2 0 000 3.5H19" /><path d="M5 19V5a1.5 1.5 0 011.5-1.5M12.5 6.5v7M10 9h5" /></>,
  ribbon: <path d="M7 3.5h10v17l-5-4-5 4z" />,
  copy: <><rect x="8" y="8" width="12" height="12" /><path d="M16 8V4H4v12h4" /></>,
  share: <path d="M12 15V3.5M8 7l4-3.5L16 7M5 12v8.5h14V12" />,
  cal: <><rect x="3.5" y="5" width="17" height="15.5" rx="1" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  play: <path d="M8 5.5v13l10.5-6.5z" />,
  pause: <path d="M8 5.5v13M16 5.5v13" />,
  stop: <rect x="6.5" y="6.5" width="11" height="11" rx="1" />,
  list: <path d="M8 6.5h12M8 12h12M8 17.5h12M4 6.5h.01M4 12h.01M4 17.5h.01" />,
  check: <path d="M5 12.5l4.5 4.5L19 7" />,
  plus: <path d="M12 5v14M5 12h14" />,
  moon: <path d="M19.5 14.5A8 8 0 019.5 4.5a8 8 0 1010 10z" />,
  bell: <><path d="M6 16.5V11a6 6 0 0112 0v5.5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 004 0" /></>,
} as const;
export type MissalIconName = keyof typeof PATHS;

/** A line icon in the book's own hand: 1.5 stroke, round ends. */
export function Ic({ name, size = 22, stroke = 1.5 }: { name: MissalIconName; size?: number; stroke?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name]}
    </svg>
  );
}

/** The cross pattée that sits in the middle of a red rule. */
export function Pattee({ size = 14 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M9 2h6l-1.5 8.5L22 9v6l-8.5-1.5L15 22H9l1.5-8.5L2 15V9l8.5 1.5z" />
    </svg>
  );
}

/** A red rule with the cross in the middle: the divider between parts of a page. */
export function Divider({ style }: { style?: CSSProperties }) {
  return <div className="hr" style={style}><Pattee size={13} /></div>;
}

/** A section heading set in the middle of a black rule. */
export function SectionHead({ children, red = false }: { children: ReactNode; red?: boolean }) {
  return (
    <div className="hr" style={{ color: red ? "var(--red)" : "var(--ink)" }}>
      <h2 className="h2" style={{ color: red ? "var(--red)" : "var(--ink)" }}>{children}</h2>
    </div>
  );
}

/** A small spaced-capitals label in red, as over a group in the contents. */
export function Label({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <div className="caps red" style={style}>{children}</div>;
}

/** The double-ruled box, for the one thing on the page that matters most. */
export function Box({ children, style, as: Tag = "section" }: { children: ReactNode; style?: CSSProperties; as?: "section" | "div" }) {
  return <Tag className="box"><div style={style}>{children}</div></Tag>;
}

/** The diamond in the Church's colour for the day. */
export function LitMark({ colour }: { colour: "white" | "violet" | "red" | "rose" | "green" | "gold" | string }) {
  const fill: Record<string, CSSProperties> = {
    white: { background: "var(--paper)", border: "1.5px solid var(--lit-white)" },
    gold: { background: "var(--paper)", border: "1.5px solid var(--lit-white)" },
    violet: { background: "var(--lit-violet)" },
    red: { background: "var(--red)" },
    rose: { background: "var(--lit-rose)" },
    green: { background: "var(--lit-green)" },
  };
  return <span aria-hidden="true" style={{ display: "inline-block", width: 9, height: 9, transform: "rotate(45deg)", flexShrink: 0, ...(fill[colour] ?? fill.green) }} />;
}

/** A contents row: the name, a dotted leader, and a detail in italics. */
export function Row({ href, onClick, name, detail, style }: { href?: string; onClick?: () => void; name: ReactNode; detail?: ReactNode; style?: CSSProperties }) {
  const inner = (
    <>
      <span>{name}</span>
      <span className="lead" aria-hidden="true" />
      {detail != null && <span className="soft" style={{ fontStyle: "italic", fontSize: 16 }}>{detail}</span>}
    </>
  );
  if (href) return <Link className="row" href={href} style={style}>{inner}</Link>;
  if (onClick) return <button className="row" onClick={onClick} style={{ width: "100%", background: "none", border: 0, textAlign: "left", font: "inherit", ...style }}>{inner}</button>;
  return <div className="row" style={style}>{inner}</div>;
}

/** The tick box of Your Day and the examination: a red cross when marked. */
export function Tick({ on }: { on: boolean }) {
  return <span className="ck" aria-hidden="true">{on && <Pattee size={13} />}</span>;
}

/** An engraving in its ruled frame. Night pages reverse it (missal.css). */
export function Plate({ name, width, height, alt, frame = true, lazy = false, className = "", style }: {
  name: PlateKey | BookPlate; width: number | string; height: number | string; alt?: string; frame?: boolean; lazy?: boolean; className?: string; style?: CSSProperties;
}) {
  const p = plateOf(name);
  // The frame takes the shape of its engraving, as large as the room given allows, so the
  // picture fills it and no blank band is left inside the rule.
  const edge = frame ? 10 : 0; // the rule and the air inside it, both sides
  if (typeof height === "number" && (typeof width === "number" || width === "auto")) {
    const tall = height - edge, wide = typeof width === "number" ? width - edge : Infinity;
    const k = Math.min(wide / p.width, tall / p.height);
    width = Math.round(p.width * k) + edge;
    height = Math.round(p.height * k) + edge;
  }
  return (
    <div className={`${frame ? "fr " : ""}plate ${className}`.trim()} style={{ width, height, flexShrink: 0, ...style }}>
      {/* A plain img: the plates are already small webp files, kept on the phone by the service worker. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="eng" src={p.src} alt={alt ?? p.alt} loading={lazy ? "lazy" : undefined} draggable={false} />
    </div>
  );
}

/** Versicle and response, each with its red mark. */
export function Versicle({ v, r }: { v: ReactNode; r?: ReactNode }) {
  return (
    <div className="vr">
      <span className="red" aria-hidden="true">℣.</span><span>{v}</span>
      {r != null && <><span className="red" aria-hidden="true">℟.</span><span style={{ fontWeight: 600 }}>{r}</span></>}
    </div>
  );
}

/** The mark shown while a page opens. */
export function PageLoading({ label = "Opening the page…" }: { label?: string }) {
  return (
    <div role="status" style={{ display: "flex", flexDirection: "column", gap: 14, padding: "28px 22px" }}>
      <span className="rub" style={{ fontSize: 16.5 }}>{label}</span>
      <div className="ldr" style={{ width: "70%", height: 30 }} />
      <div className="ldr" style={{ width: "100%" }} />
      <div className="ldr" style={{ width: "92%" }} />
      <div className="ldr" style={{ width: "60%" }} />
    </div>
  );
}
