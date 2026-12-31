/** The running head of each page: the title in small capitals and, under it, a red
 *  italic line. A page's own session may change only its own lines here. */
export const TITLES: Record<string, [string, string | null]> = {
  "/": ["Today", null],
  "/pray": ["Pray", "Every prayer in the book"],
  "/readings": ["Readings", null],
  "/hours": ["The Hours", "Liturgy of the Hours"],
  "/rosary": ["The Holy Rosary", null],
  "/holy-face": ["The Holy Face", "Chaplet"],
  "/divine-mercy": ["Divine Mercy", "Chaplet"],
  "/saints": ["About This Day", null],
  "/calendar": ["The Church Year", null],
  "/playlist": ["My Playlist", null],
  "/devotions": ["Devotions", "Prayers for every hour"],
  "/auxilium": ["Auxilium", "Help of Christians"],
  "/practice-love": ["Audiobook", "St. Alphonsus Liguori"],
  "/confession": ["Confession", null],
  "/settings": ["Settings", "Screen and voice"],
};

/** Where the back button goes, and so which of the four places a page belongs to. */
export const PARENT: Record<string, string> = {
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
