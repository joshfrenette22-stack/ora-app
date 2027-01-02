/** The running head of each page: the title in small capitals and, under it, a red
 *  italic line. A page's own session may change only its own lines here. */
export const TITLES: Record<string, [string, string | null]> = {
  "/": ["Today", null],
  "/pray": ["Pray", "Every prayer in the app"],
  "/readings": ["Readings", null],
  "/bible": ["The Bible", "Douay-Rheims"],
  "/hours": ["The Hours", "Liturgy of the Hours"],
  "/rosary": ["The Holy Rosary", null],
  "/holy-face": ["The Holy Face", "Chaplet"],
  "/divine-mercy": ["Divine Mercy", "Chaplet"],
  "/saints": ["About This Day", null],
  "/calendar": ["The Liturgical Year", null],
  "/playlist": ["My Playlist", null],
  "/devotions": ["Devotions", "Prayers for every hour"],
  "/protection": ["Prayers for Protection", null],
  "/practice-love": ["The Love of Jesus Christ", null],
  "/confession": ["Confession", null],
  "/settings": ["Settings", "Screen and voice"],
  "/settings/voice": ["The Voice", "Settings"],
  "/settings/you": ["Settings", "Your streak, other phone and data"],
  "/settings/account": ["Your Account", null],
  "/settings/code": ["Use on Another Phone", "Settings"],
  "/settings/reminder": ["Settings", null],
  "/settings/privacy": ["Privacy", null],
  "/settings/terms": ["Terms", null],
  "/settings/delete": ["Delete My Data", null],
  "/settings/about": ["About", null],
  "/settings/credits": ["Credits", null],
  "/settings/contact": ["Write to Us", null],
};

/** Where the back button goes, and so which of the five places a page belongs to. */
export const PARENT: Record<string, string> = {
  "/rosary": "/pray",
  "/hours": "/pray",
  "/devotions": "/pray",
  "/holy-face": "/pray",
  "/divine-mercy": "/pray",
  "/protection": "/pray",
  "/practice-love": "/pray",
  "/confession": "/pray",
  "/playlist": "/pray",
  "/saints": "/calendar",
  "/settings": "/",
  "/settings/voice": "/settings",
  "/settings/you": "/settings",
  "/settings/reminder": "/settings",
  "/settings/account": "/settings/you",
  "/settings/code": "/settings/you",
  "/settings/privacy": "/settings/you",
  "/settings/terms": "/settings/account",
  "/settings/delete": "/settings/you",
  "/settings/about": "/settings/you",
  "/settings/credits": "/settings/you",
  "/settings/contact": "/settings/you",
};

/* A page that opens a leaf of its own (a "#" inside the same address) says so here, so
 * the running head can show that leaf's line and Back can return to the page's list. */
export interface Leaf { sub: string | null; /** Stands in for the page's own name. */ title?: string }
let leaf: Leaf | null = null;
const listeners = new Set<() => void>();

/** Set by a page while one of its leaves is open; null when its list is showing. */
export function setLeafHead(next: Leaf | null) {
  if (leaf?.sub === next?.sub && leaf?.title === next?.title && !leaf === !next) return;
  leaf = next;
  listeners.forEach((l) => l());
}
export function subscribeLeafHead(l: () => void) {
  listeners.add(l);
  return () => { listeners.delete(l); };
}
export const leafHead = () => leaf;

/** Opens a leaf of the page on screen from outside it; "" for the page's own list. */
export function goToLeaf(next: string) {
  window.history.pushState(null, "", next ? `#${next}` : window.location.pathname);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}
