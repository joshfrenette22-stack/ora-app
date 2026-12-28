"use client";
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Cross, Logomark } from "./Sacred";
import { SeasonBadge, LucideIcon } from "./UI";
import { useTheme } from "./ThemeProvider";
import { fetchToday } from "@/lib/todayData";
import { FloatingPlayer, MediaSessionManager } from "./PrayerPlayer";
import { TestLog } from "./TestLog";
import { SearchOverlay } from "./SearchOverlay";

/** The four places of the app. Everything prayed lives under Pray. */
const NAV = [
  { id: "/", label: "Today", lucide: "sun" },
  { id: "/pray", label: "Pray", cross: true },
  { id: "/readings", label: "Readings", lucide: "book-open" },
  { id: "/calendar", label: "Church year", lucide: "calendar" },
];

// Shortcuts under Pray, on a computer only: a phone finds them on the Pray page.
const PRAY_LINKS = [
  { id: "/rosary", label: "The Rosary" },
  { id: "/hours", label: "The Hours" },
  { id: "/devotions", label: "Devotions" },
  { id: "/confession", label: "Confession" },
  { id: "/playlist", label: "My playlist" },
];

// Where the back button goes, and so which of the four places a page belongs to.
const PARENT: Record<string, string> = {
  "/rosary": "/pray",
  "/hours": "/pray",
  "/devotions": "/pray",
  "/holy-face": "/pray",
  "/divine-mercy": "/pray",
  "/auxilium": "/pray",
  "/practice-love": "/pray",
  "/confession": "/pray",
  "/playlist": "/pray",
  "/saints": "/calendar",
  "/settings": "/",
};

const navActive = (pathname: string) => (pathname === "/settings" ? "" : PARENT[pathname] ?? pathname);

// Sunday lectionary cycle (A/B/C). The liturgical year is named for the
// calendar year it ends in; it begins on the First Sunday of Advent
// (the fourth Sunday before Christmas).
function lectionaryYear(now: Date): string {
  const y = now.getFullYear();
  const dec25 = new Date(y, 11, 25);
  const dow = dec25.getDay();
  const adventStart = new Date(y, 11, 25 - (dow === 0 ? 7 : dow) - 21);
  const litYear = now >= adventStart ? y + 1 : y;
  return ["C", "A", "B"][litYear % 3];
}

const TITLES: Record<string, [string, string | null]> = {
  "/": ["Today", null],
  "/pray": ["Pray", null],
  "/readings": ["Readings", null],
  "/hours": ["The Hours", "Liturgy of the Hours"],
  "/rosary": ["The Rosary", null],
  "/holy-face": ["Holy Face", "Chaplet"],
  "/divine-mercy": ["Divine Mercy", "Chaplet"],
  "/saints": ["About this day", null],
  "/calendar": ["The Church year", null],
  "/playlist": ["My playlist", "Build your prayer sequence"],
  "/devotions": ["Devotions", "Prayers for every hour"],
  "/auxilium": ["Auxilium Christianorum", "Help of Christians · Daily Prayers"],
  "/practice-love": ["The Practice of the Love of Jesus Christ", "St. Alphonsus Liguori · Audiobook"],
  "/confession": ["Confession", "Examine · prepare · be cleansed"],
  "/settings": ["Settings", "Screen & voice"],
};

function Sidebar({ active, pathname }: { active: string; pathname: string }) {
  const { night, setNight } = useTheme();
  // Empty until the day is known: a guess would be read as today's.
  const [lit, setLit] = useState<{ label: string; badgeSeason: string } | null>(null);
  const [dayLabel, setDayLabel] = useState<string | null>(null);
  // Resolved on the client — the server may render in a different timezone.
  const [dateLabel, setDateLabel] = useState<string | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDateLabel(new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }));
    let alive = true;
    fetchToday()
      .then((d) => {
        if (!alive) return;
        setLit(d.liturgical);
        setDayLabel(d.saint.name);
      })
      .catch(() => {});
    return () => { alive = false; };
  }, []);

  return (
    <div className="pw-sidebar" style={{ width: 256, flexShrink: 0, background: "var(--bone-raised)", display: "flex", flexDirection: "column", padding: "26px 0", borderRight: "1px solid var(--stone-200)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "0 24px 26px" }}>
        <span style={{ color: "var(--gold)" }}><Logomark size={32} /></span>
        <div style={{ fontFamily: "var(--font-display)", fontWeight: 800, fontSize: 14, letterSpacing: ".16em", color: "var(--ink)", lineHeight: 1.15 }}>
          PRAYER<br />WARRIOR
        </div>
      </div>
      <nav aria-label="Main" style={{ padding: "0 14px", display: "flex", flexDirection: "column", gap: 3 }}>
        {NAV.map((n) => {
          const on = active === n.id;
          return (
            <Fragment key={n.id}>
              <Link href={n.id} aria-current={pathname === n.id ? "page" : undefined} style={{
                display: "flex", alignItems: "center", gap: 13, padding: "11px 14px", borderRadius: 12, textDecoration: "none",
                background: on ? "var(--gold-faint)" : "transparent",
                color: on ? "var(--gold-deep)" : "var(--ink-500)",
                fontFamily: "var(--font-body)", fontSize: 16, fontWeight: on ? 700 : 500,
              }}>
                <span style={{ width: 22, display: "grid", placeItems: "center", color: on ? "var(--gold)" : "var(--stone-400)" }}>
                  {n.cross ? <Cross size={17} /> : <LucideIcon name={n.lucide!} size={19} stroke={on ? 2 : 1.7} />}
                </span>
                {n.label}
              </Link>
              {n.id === "/pray" && PRAY_LINKS.map((l) => (
                <Link key={l.id} href={l.id} aria-current={pathname === l.id ? "page" : undefined}
                  style={{ padding: "8px 14px 8px 49px", borderRadius: 12, textDecoration: "none", fontFamily: "var(--font-body)", fontSize: 15, fontWeight: pathname === l.id ? 700 : 500, color: pathname === l.id ? "var(--gold-deep)" : "var(--ink-500)" }}>
                  {l.label}
                </Link>
              ))}
            </Fragment>
          );
        })}
      </nav>
      <div style={{ marginTop: "auto", padding: "0 22px" }}>
        <div style={{ height: 1, background: "var(--stone-200)", margin: "0 0 16px" }} />
        <SeasonBadge season={lit?.badgeSeason}>{lit?.label ?? " "}</SeasonBadge>
        <div style={{ fontFamily: "var(--font-body)", fontSize: 13, color: "var(--stone-400)", marginTop: 7 }}>
          {[dateLabel, dayLabel].filter(Boolean).join(" · ") || " "}
        </div>
        <button
          onClick={() => setNight(!night)}
          aria-label="Toggle night mode"
          style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 16, border: "none", background: "transparent", cursor: "pointer", padding: 0 }}
        >
          <span style={{ width: 34, height: 34, borderRadius: "50%", background: "var(--gold-faint)", color: "var(--gold-deep)", display: "grid", placeItems: "center" }}>
            <LucideIcon name={night ? "sun" : "moon"} size={16} />
          </span>
          <span style={{ fontFamily: "var(--font-body)", fontSize: 14, color: "var(--ink-500)" }}>
            {night ? "Day mode" : "Night mode"}
          </span>
        </button>
      </div>
    </div>
  );
}

// Pages whose body opens with its own large hero heading — the content bar
// shows only chrome (back button, actions) there so the title isn't doubled.
const HERO_PAGES = new Set(["/auxilium", "/practice-love", "/confession"]);

function ContentBar({ title, sub, pathname, onSearch }: { title: string | null; sub: string | null; pathname: string; onSearch: () => void }) {
  const { night, setNight } = useTheme();
  const router = useRouter();

  // Subtitles that depend on the day are worked out in the browser, so they are right
  // for the person's own time zone. They stay empty until known.
  const [liveSub, setLiveSub] = useState<{ pathname: string; text: string } | null>(null);
  useEffect(() => {
    const now = new Date();
    if (pathname === "/readings") {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLiveSub({ pathname, text: `Lectionary · Year ${lectionaryYear(now)}` });
    } else if (pathname === "/") {
      setLiveSub({ pathname, text: now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) });
    }
  }, [pathname]);

  const shownSub = liveSub?.pathname === pathname ? liveSub.text : sub;
  const iconBtn: React.CSSProperties = {
    width: 42, height: 42, borderRadius: "50%", border: "1px solid var(--stone-200)",
    background: "var(--bone-raised)", color: "var(--ink-500)", cursor: "pointer",
    display: "grid", placeItems: "center",
  };
  const parent = PARENT[pathname];
  return (
    <div className="pw-contentbar" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "22px 44px", borderBottom: "1px solid var(--stone-200)" }}>
      {parent && (
        <button
          className="pw-iconbtn"
          style={{ ...iconBtn, marginRight: 14, flexShrink: 0 }}
          aria-label="Back"
          onClick={() => router.push(parent)}
        >
          <LucideIcon name="arrow-left" size={19} />
        </button>
      )}
      <div style={{ minWidth: 0, marginRight: "auto" }}>
        {title && shownSub && (
          <div style={{ fontFamily: "var(--font-display)", fontWeight: 600, fontSize: 13, letterSpacing: ".02em", color: "var(--stone-400)" }}>
            {shownSub}
          </div>
        )}
        {title && (
          <div className="pw-contentbar-title" style={{ fontFamily: "var(--font-serif)", fontWeight: 500, fontSize: 25, letterSpacing: "-.01em", color: "var(--ink)", marginTop: shownSub ? 2 : 0 }}>
            {title}
          </div>
        )}
      </div>
      <div style={{ display: "flex", gap: 10, flexShrink: 0, marginLeft: 14 }}>
        <button className="pw-iconbtn" style={iconBtn} aria-label="Search" onClick={onSearch}>
          <LucideIcon name="search" size={19} />
        </button>
        {/* Night toggle — the sidebar's copy is hidden on phones, so surface it here. */}
        <button className="pw-mobile-only pw-iconbtn" onClick={() => setNight(!night)} aria-label="Toggle night mode" style={{ ...iconBtn, placeItems: "center" }}>
          <LucideIcon name={night ? "sun" : "moon"} size={19} />
        </button>
        <button className="pw-iconbtn" style={iconBtn} aria-label="Settings" onClick={() => router.push("/settings")}>
          <LucideIcon name="settings" size={19} />
        </button>
      </div>
    </div>
  );
}

function BottomNav({ active }: { active: string }) {
  return (
    <nav
      className="pw-bottomnav"
      aria-label="Main"
      style={{
        position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 50,
        background: "var(--bone-raised)", borderTop: "1px solid var(--stone-200)",
        boxShadow: "0 -6px 22px rgba(45,30,18,.07)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
        alignItems: "stretch", justifyContent: "space-around",
      }}
    >
      {NAV.map((n) => {
        const on = active === n.id;
        return (
          <Link
            key={n.id}
            href={n.id}
            aria-current={on ? "page" : undefined}
            style={{
              flex: 1, minWidth: 0, minHeight: 66, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4,
              textDecoration: "none", color: on ? "var(--gold-deep)" : "var(--ink-500)",
            }}
          >
            <span style={{ display: "grid", placeItems: "center", height: 28, width: 56, borderRadius: 999, background: on ? "var(--gold-faint)" : "transparent" }}>
              {n.cross ? <Cross size={19} /> : <LucideIcon name={n.lucide!} size={22} stroke={on ? 2 : 1.7} />}
            </span>
            <span style={{ fontFamily: "var(--font-display)", fontSize: 13, fontWeight: on ? 700 : 600 }}>{n.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const titleEntry = TITLES[pathname] || ["Prayer Warrior", null];
  const active = navActive(pathname);
  const [searchOpen, setSearchOpen] = useState(false);

  // The scroll container persists across route changes, so reset it manually.
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollRef.current?.scrollTo(0, 0);
  }, [pathname]);

  // "/" or Cmd/Ctrl+K opens search anywhere (except while typing).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
      if (!typing && (e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k"))) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div style={{ height: "100vh", display: "flex", fontFamily: "var(--font-body)" }}>
      <Sidebar active={active} pathname={pathname} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "var(--bone)", minWidth: 0 }}>
        <ContentBar
          title={HERO_PAGES.has(pathname) ? null : titleEntry[0]}
          sub={HERO_PAGES.has(pathname) ? null : titleEntry[1]}
          pathname={pathname}
          onSearch={() => setSearchOpen(true)}
        />
        <div ref={scrollRef} className="pw-scroll" style={{ flex: 1, overflowY: "auto", minHeight: 0 }}>
          {children}
        </div>
      </div>
      <FloatingPlayer />
      <MediaSessionManager /><TestLog />
      <BottomNav active={active} />
      {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
    </div>
  );
}
