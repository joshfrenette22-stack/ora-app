"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { Ic, Pattee, Tick } from "@/components/Missal";
import { ListenButton, SpokenText, useNarration, useRegisterNarration, wordHandler, type NarrationSegment } from "@/components/PrayerPlayer";
import { moodOfPrayer } from "@/lib/moods";
import { PRAYER_CATALOG, CATEGORIES, type Prayer } from "@/data/prayers";
import { markPrayed } from "@/lib/journey";
import { onPlaylistChange, savedPlaylist, savePlaylist } from "@/lib/playlist";
import { Page, RuleHead, capital, inWords } from "../devotions/parts";

// ── Helpers ──────────────────────────────────────────────────────────────────

function prayerById(id: string): Prayer | undefined {
  return PRAYER_CATALOG.find((p) => p.id === id);
}

const LINK: CSSProperties = { minHeight: 44, display: "inline-flex", alignItems: "center", alignSelf: "flex-start", textDecoration: "underline", textUnderlineOffset: 3, background: "none", border: 0, padding: 0, font: "inherit" };

// ── Choosing prayers: a leaf of its own, over the whole screen (design/boards/PlaylistPick.html) ──

function PrayerPicker({ onAdd, onClose }: { onAdd: (ids: string[]) => void; onClose: () => void }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [cat, setCat] = useState<string | null>(null);
  // The prayers ticked, in the order they were ticked: that is the order they are added in.
  const [chosen, setChosen] = useState<string[]>([]);
  const backRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    backRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const filtered = useMemo(() => {
    let list = PRAYER_CATALOG;
    if (cat) list = list.filter((p) => p.category === cat);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((p) => p.title.toLowerCase().includes(q) || p.sub?.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
    }
    return list;
  }, [search, cat]);

  const toggle = (id: string) => setChosen((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const n = chosen.length;

  return (
    <div role="dialog" aria-modal="true" aria-label="Add a Prayer"
      style={{ position: "fixed", inset: 0, zIndex: 300, background: "var(--paper)", display: "flex", flexDirection: "column" }}>
      <header style={{ padding: "calc(10px + env(safe-area-inset-top, 0px)) 10px 0", flexShrink: 0 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", minHeight: 48 }}>
          <button ref={backRef} className="ib" aria-label="Back" onClick={onClose}><Ic name="back" /></button>
          <h2 className="sc" style={{ margin: 0, fontSize: 19, fontWeight: 600, lineHeight: 1.15, textAlign: "center", minWidth: 0 }}>Add a Prayer</h2>
          <button className="ib" aria-label="Settings" onClick={() => router.push("/settings")}><Ic name="gear" /></button>
        </div>
        <div className="rule2" style={{ margin: "6px 12px 0" }} />
      </header>

      <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
        <div className="gut" style={{ maxWidth: 640, margin: "0 auto", padding: "18px 22px 18px", display: "flex", flexDirection: "column", gap: 18 }}>
          <input
            className="field"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prayers"
            aria-label="Search prayers"
          />

          <div role="group" aria-label="Kind of prayer" style={{ display: "flex", columnGap: 16, borderBottom: "1px solid var(--edge)" }}>
            <button className={`tab sc${!cat ? " on" : ""}`} aria-pressed={!cat} onClick={() => setCat(null)} style={{ fontSize: 18, marginBottom: -1, flexShrink: 0, minWidth: 44, justifyContent: "center" }}>All</button>
            {CATEGORIES.map((c) => (
              <button key={c} className={`tab sc${cat === c ? " on" : ""}`} aria-pressed={cat === c} onClick={() => setCat(cat === c ? null : c)} style={{ fontSize: 18, marginBottom: -1, flexShrink: 0, minWidth: 44, justifyContent: "center" }}>
                {c}
              </button>
            ))}
          </div>

          <div style={{ borderBottom: "1px solid var(--edge)", marginTop: -18 }}>
            {filtered.map((p, i) => {
              const on = chosen.includes(p.id);
              return (
                <button key={p.id} aria-pressed={on} onClick={() => toggle(p.id)}
                  style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 52, width: "100%", border: 0, borderTop: i === 0 ? 0 : "1px solid var(--edge)", background: "none", textAlign: "left", padding: "4px 0", font: "inherit" }}>
                  <Tick on={on} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontSize: 20, fontWeight: 500 }}>{p.title}</span>
                    {p.sub && <span className="soft" style={{ fontStyle: "italic", fontSize: 16 }}> · {p.sub}</span>}
                  </span>
                  <span className="sc soft" style={{ fontSize: 16 }}>{p.category}</span>
                </button>
              );
            })}
            {filtered.length === 0 && <p className="soft" style={{ fontStyle: "italic", padding: "24px 0", textAlign: "center" }}>No prayers found</p>}
          </div>
        </div>
      </div>

      {/* The main button stays in reach, under the list. */}
      <div className="gut" style={{ flexShrink: 0, width: "100%", maxWidth: 640, margin: "0 auto", padding: "12px 22px calc(12px + env(safe-area-inset-bottom, 0px))", borderTop: "1px solid var(--edge)" }}>
        <button className="btn" style={{ width: "100%" }} disabled={n === 0} onClick={() => onAdd(chosen)}>
          {n === 0 ? "Add a prayer" : `Add ${inWords(n)} ${n === 1 ? "prayer" : "prayers"}`}
        </button>
      </div>
    </div>
  );
}

// ── One prayer of the playlist ───────────────────────────────────────────────

function PlaylistItem({
  prayer,
  index,
  isActive,
  wordIndex,
  onWord,
  onRemove,
  onMoveUp,
  onMoveDown,
  isFirst,
  isLast,
}: {
  prayer: Prayer;
  index: number;
  isActive: boolean;
  wordIndex: number;
  onWord?: (word: number) => void;
  onRemove: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  isFirst: boolean;
  isLast: boolean;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <li style={{ borderTop: "1px solid var(--edge)" }} aria-current={isActive ? "true" : undefined}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 56 }}>
        <span className="red" aria-hidden="true" style={{ fontFamily: "var(--font-initial)", fontSize: 22, width: 26, flexShrink: 0 }}>{index + 1}</span>
        {/* The name opens the words of the prayer. */}
        <button aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
          style={{ flex: 1, minWidth: 0, minHeight: 44, padding: 0, textAlign: "left", background: "none", border: 0, fontSize: 21, fontWeight: isActive ? 600 : 500, lineHeight: 1.2, color: isActive ? "var(--red)" : undefined }}>
          {prayer.title}
        </button>
        <button className="ib" aria-label={`Move ${prayer.title} up`} disabled={isFirst} onClick={onMoveUp} style={{ opacity: isFirst ? 0.3 : 1 }}><Ic name="up" size={20} /></button>
        <button className="ib" aria-label={`Move ${prayer.title} down`} disabled={isLast} onClick={onMoveDown} style={{ opacity: isLast ? 0.3 : 1 }}><Ic name="down" size={20} /></button>
        <button className="ib" aria-label={`Take ${prayer.title} out`} onClick={onRemove}><Ic name="x" size={20} /></button>
      </div>
      {expanded && (
        <div style={{ padding: "0 0 14px 34px" }}>
          {prayer.sub && <p className="rub" style={{ fontSize: 16.5 }}>{prayer.sub}</p>}
          <SpokenText as="p" text={prayer.text} active={isActive} wordIndex={wordIndex} onWord={onWord} />
        </div>
      )}
    </li>
  );
}

// ── Main page ────────────────────────────────────────────────────────────────

export default function PlaylistPage() {
  const [ids, setIds] = useState<string[] | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  // The button that opened the choosing leaf: the reader goes back to it.
  const opener = useRef<HTMLElement | null>(null);

  // Kept on the phone, and changed from another one when there's a code.
  useEffect(() => {
    const read = () => setIds(savedPlaylist() ?? []);
    read();
    return onPlaylistChange(read);
  }, []);

  const updateIds = useCallback((next: string[]) => {
    setIds(next);
    savePlaylist(next);
  }, []);

  // A saved playlist may contain retired prayers. Edits and playback must
  // use the same positions as the visible rows, including repeated prayers.
  const prayers = useMemo(() => (ids ?? []).map(prayerById).filter((p): p is Prayer => p !== undefined), [ids]);
  const list = useMemo(() => prayers.map((p) => p.id), [prayers]);

  const addPrayers = useCallback((added: string[]) => {
    // Allow duplicates (e.g. multiple Hail Marys) — just append
    updateIds([...list, ...added]);
  }, [list, updateIds]);

  const removePrayer = useCallback((index: number) => {
    const next = [...list];
    next.splice(index, 1);
    updateIds(next);
  }, [list, updateIds]);

  const moveUp = useCallback((index: number) => {
    if (index <= 0) return;
    const next = [...list];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    updateIds(next);
  }, [list, updateIds]);

  const moveDown = useCallback((index: number) => {
    if (index >= list.length - 1) return;
    const next = [...list];
    [next[index], next[index + 1]] = [next[index + 1], next[index]];
    updateIds(next);
  }, [list, updateIds]);

  const clearAll = useCallback(() => { updateIds([]); }, [updateIds]);

  const openPicker = (e: React.MouseEvent<HTMLElement>) => { opener.current = e.currentTarget; setPickerOpen(true); };
  const closePicker = useCallback(() => {
    setPickerOpen(false);
    // After the leaf is gone, so the button is there to take the focus.
    setTimeout(() => opener.current?.focus(), 0);
  }, []);

  // Build narration segments from the playlist
  const segments = useMemo<NarrationSegment[]>(
    () => prayers.map((p, i) => ({ id: `${p.id}-${i}`, label: p.title, text: p.text })),
    [prayers],
  );

  const narration = useNarration({ segments, onComplete: () => markPrayed("devotion") });
  useRegisterNarration(narration, "My Playlist", false, "app-icon-crucifix", moodOfPrayer(narration.current?.label ?? ""));

  const speaking = narration.status !== "idle";
  const n = prayers.length;

  // Nothing is drawn until the phone has said what it keeps: an empty box would be read as an empty playlist.
  if (ids === null) return null;

  return (
    <>
      {n === 0 ? (
        <Page>
          <p>Put your prayers in your own order, then pray them through in one go.</p>
          <div className="box">
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: 10, padding: "30px 18px" }}>
              <span className="red"><Pattee size={22} /></span>
              <h2 className="h2">Your playlist is empty</h2>
              <button className="btn" style={{ width: "100%", marginTop: 6 }} onClick={openPicker}>Add your first prayer</button>
            </div>
          </div>
        </Page>
      ) : (
        <Page>
          {/* Before it begins, the one red button; once it is being read, the player's own. */}
          {speaking ? (
            <ListenButton narration={narration} label="Pray My Playlist" />
          ) : narration.supported && (
            <button className="btn" onClick={() => narration.play()}>
              <Ic name="play" size={18} />
              {n === 1 ? "Pray this prayer" : n === 2 ? "Pray both" : `Pray all ${inWords(n)}`}
            </button>
          )}
          {!speaking && narration.notice && <p className="rub" role="status">{narration.notice}</p>}

          <section>
            <RuleHead>{capital(inWords(n))} {n === 1 ? "prayer" : "prayers"}</RuleHead>
            <ol style={{ listStyle: "none", margin: "8px 0 0", padding: 0, borderBottom: "1px solid var(--edge)" }}>
              {prayers.map((p, i) => (
                <PlaylistItem
                  key={`${p.id}-${i}`}
                  prayer={p}
                  index={i}
                  isActive={speaking && narration.index === i}
                  wordIndex={narration.wordIndex}
                  onWord={wordHandler(narration, i)}
                  onRemove={() => removePrayer(i)}
                  onMoveUp={() => moveUp(i)}
                  onMoveDown={() => moveDown(i)}
                  isFirst={i === 0}
                  isLast={i === n - 1}
                />
              ))}
            </ol>
          </section>

          <button className="btn btn2" onClick={openPicker}>Add a prayer</button>
          <p className="soft" style={{ fontStyle: "italic", fontSize: 17 }}>Kept on this phone, and on your other phone if you use a code.</p>
          <button className="rub" style={LINK} onClick={clearAll}>Clear all</button>
        </Page>
      )}

      {pickerOpen && (
        <PrayerPicker
          onAdd={(added) => { addPrayers(added); closePicker(); }}
          onClose={closePicker}
        />
      )}
    </>
  );
}
