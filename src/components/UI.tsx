"use client";
import type { ReactNode, CSSProperties } from "react";
import {
  ALargeSmall, Anchor, ArrowLeft, ArrowRight, Bell, BookOpen, Bookmark, Calendar, Check,
  ChevronDown, ChevronRight, ChevronUp, Clock, Cross as CrossIcon, Crown, Feather, Flame, Flower, Gauge, Heart,
  List, ListMusic, Loader, Mic, Moon, Music, Pause, Play, Plus, RefreshCw, Search, Settings,
  Shield, SkipBack, SkipForward, Sparkles, Square, Star, Sun, Sunrise, Sunset, Trash2, Utensils,
  Volume2, Wine, X,
  type LucideProps,
} from "lucide-react";
import { Cross } from "./Sacred";

const LIT: Record<string, { c: string; label: string }> = {
  green: { c: "var(--lit-green)", label: "Ordinary Time" },
  violet: { c: "var(--lit-violet)", label: "Lent" },
  red: { c: "var(--lit-red)", label: "Memorial" },
  gold: { c: "var(--gold)", label: "Solemnity" },
  rose: { c: "var(--lit-rose)", label: "Gaudete" },
};

export function SeasonBadge({ season = "green", children, dark = false }: { season?: string; children?: ReactNode; dark?: boolean }) {
  const s = LIT[season] || LIT.green;
  const c = dark ? "var(--gold-bright)" : s.c;
  return (
    <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 13, letterSpacing: ".02em", color: c, display: "inline-flex", alignItems: "center", gap: 7 }}>
      <span style={{ width: 7, height: 7, borderRadius: "50%", background: dark ? "var(--gold-bright)" : s.c }} />
      {children || s.label}
    </span>
  );
}

export function Kicker({ children, style = {} }: { children: ReactNode; style?: CSSProperties }) {
  return (
    <div style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: 13, letterSpacing: ".01em", color: "var(--ink-700)", ...style }}>
      {children}
    </div>
  );
}

export function Btn({ variant = "primary", children, onClick, icon, style = {}, full = false }: {
  variant?: "primary" | "ink" | "ghost";
  children: ReactNode;
  onClick?: () => void;
  icon?: ReactNode;
  style?: CSSProperties;
  full?: boolean;
}) {
  const base: CSSProperties = {
    fontFamily: "var(--font-display)",
    fontWeight: 600,
    fontSize: 14,
    letterSpacing: ".005em",
    border: "none",
    borderRadius: 11,
    padding: "13px 24px",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    whiteSpace: "nowrap",
    width: full ? "100%" : undefined,
    transition: "transform .14s, filter .14s",
  };
  const variants: Record<string, CSSProperties> = {
    primary: { background: "var(--gilt)", color: "#2A2008", boxShadow: "var(--shadow-gold)" },
    ink: { background: "var(--ink)", color: "var(--gold-bright)" },
    ghost: { background: "transparent", color: "var(--gold-deep)", boxShadow: "inset 0 0 0 1.5px var(--gold)" },
  };
  return (
    <button
      onClick={onClick}
      style={{ ...base, ...variants[variant], ...style }}
      onMouseDown={(e) => ((e.currentTarget as HTMLElement).style.transform = "translateY(1px)")}
      onMouseUp={(e) => ((e.currentTarget as HTMLElement).style.transform = "")}
      onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.transform = "")}
    >
      {icon}
      {children}
    </button>
  );
}

// Named one by one, so that a phone downloads these icons and not the whole set.
const ICONS: Record<string, React.ComponentType<LucideProps>> = {
  "a-large-small": ALargeSmall,
  anchor: Anchor,
  "arrow-left": ArrowLeft,
  "arrow-right": ArrowRight,
  bell: Bell,
  "book-open": BookOpen,
  bookmark: Bookmark,
  calendar: Calendar,
  check: Check,
  "chevron-down": ChevronDown,
  "chevron-right": ChevronRight,
  "chevron-up": ChevronUp,
  clock: Clock,
  cross: CrossIcon,
  crown: Crown,
  feather: Feather,
  flame: Flame,
  flower: Flower,
  gauge: Gauge,
  heart: Heart,
  list: List,
  "list-music": ListMusic,
  loader: Loader,
  mic: Mic,
  moon: Moon,
  music: Music,
  pause: Pause,
  play: Play,
  plus: Plus,
  "refresh-cw": RefreshCw,
  search: Search,
  settings: Settings,
  shield: Shield,
  "skip-back": SkipBack,
  "skip-forward": SkipForward,
  sparkles: Sparkles,
  square: Square,
  star: Star,
  sun: Sun,
  sunrise: Sunrise,
  sunset: Sunset,
  "trash-2": Trash2,
  utensils: Utensils,
  "volume-2": Volume2,
  wine: Wine,
  x: X,
  candle: Flame,
};

export function LucideIcon({ name, size = 20, stroke = 1.6 }: { name: string; size?: number; stroke?: number }) {
  const Icon = ICONS[name];
  if (Icon) return <Icon size={size} strokeWidth={stroke} />;
  return <span style={{ width: size, height: size, display: "inline-block" }} />;
}
