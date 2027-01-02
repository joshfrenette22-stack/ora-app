/** A link to another leaf, which also works opened in a new tab. */
export type Open = (leaf: string) => void;
export const turn = (open: Open, leaf: string) => ({
  href: `#${leaf}`,
  onClick: (e: React.MouseEvent) => { if (!e.metaKey && !e.ctrlKey) { e.preventDefault(); open(leaf); } },
});
