// Keeping the spoken word in sight (design/boards/Follower.html, "Rules"):
// the page scrolls only when the red word nears the bottom, and then by a few lines.

const REDUCE = "(prefers-reduced-motion: reduce)";

function scrollerOf(el: Element): Element {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const o = getComputedStyle(p).overflowY;
    if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight + 1) return p;
  }
  return document.scrollingElement ?? document.documentElement;
}

/** The part of the scroller a reader can see: its own box, less what lies over its foot. */
function sightOf(el: Element, sc: Element): { top: number; floor: number } {
  const page = sc === document.scrollingElement || sc === document.documentElement;
  const box = page ? { top: 0, bottom: window.innerHeight } : sc.getBoundingClientRect();
  let floor = box.bottom;
  if (!el.closest(".pw-fullscreen-player")) {
    // The small player and the bottom bar lie over the foot of a page.
    for (const sel of [".pw-floating-player", ".pw-bottomnav"]) {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      if (r && r.height > 0 && r.top > box.top && r.top < floor) floor = r.top;
    }
  }
  return { top: box.top, floor };
}

const smooth = (): ScrollBehavior => (window.matchMedia?.(REDUCE).matches ? "auto" : "smooth");

let lastMove = 0;
let exploringUntil = 0;

// Give the listener time to find another line. Programmatic scrolling does
// not fire wheel/touchmove events, so automatic following won't disable itself.
export function watchForScrolling() {
  const hold = () => { exploringUntil = Date.now() + 4000; };
  document.addEventListener("wheel", hold, { passive: true });
  document.addEventListener("touchmove", hold, { passive: true });
  return () => {
    document.removeEventListener("wheel", hold);
    document.removeEventListener("touchmove", hold);
    exploringUntil = 0;
  };
}

export function resumeFollowing() {
  exploringUntil = 0;
  lastMove = 0;
}

/** Call when the spoken word changes. Most times it does nothing. */
export function followWord(el: HTMLElement) {
  if (Date.now() < exploringUntil || document.getSelection()?.isCollapsed === false) return;
  const sc = scrollerOf(el);
  const { top, floor } = sightOf(el, sc);
  const r = el.getBoundingClientRect();
  const line = Math.max(20, r.height);
  const view = floor - top;
  let by = 0;
  if (r.top < top + line * 0.5 || r.bottom > floor + view) {
    // Out of sight altogether (the reader looked elsewhere, or the voice moved on): bring it back.
    by = r.top - (top + view * 0.25);
  } else if (r.bottom > floor - line * 1.5) {
    // Nearing the bottom: a few lines, no more. A move already under way is left to finish.
    if (Date.now() - lastMove < 700) return;
    by = Math.max(line * 4, r.bottom - (floor - line * 3));
  }
  if (Math.abs(by) < 1) return;
  lastMove = Date.now();
  sc.scrollBy({ top: by, behavior: smooth() });
}

/** Bring the head of a paragraph into sight if it isn't. `now` moves without sliding. */
export function followBlock(el: HTMLElement, now = false) {
  if (!now && Date.now() < exploringUntil) return;
  const sc = scrollerOf(el);
  const { top, floor } = sightOf(el, sc);
  const r = el.getBoundingClientRect();
  if (r.top >= top && r.top < floor - 90) return;
  lastMove = Date.now();
  sc.scrollBy({ top: r.top - top - 18, behavior: now ? "auto" : smooth() });
}
