"use client";

import { TEXT_SIZES, useTheme } from "./ThemeProvider";

/** Smaller and bigger text, for every page. */
export function TextSizeButtons() {
  const { textSize, setTextSize } = useTheme();
  const at = TEXT_SIZES.indexOf(textSize);
  return (
    <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
      {([[-1, "Smaller text", 15], [1, "Bigger text", 23]] as const).map(([step, label, fontSize]) => {
        const size = TEXT_SIZES[at + step];
        return (
          <button key={label} type="button" aria-label={label} disabled={!size} onClick={() => size && setTextSize(size)}
            style={{ width: 48, height: 48, borderRadius: "50%", border: "1px solid var(--stone-200)", background: "var(--bone-raised)", color: "var(--ink)", fontFamily: "var(--font-serif)", fontWeight: 600, fontSize, lineHeight: 1, cursor: size ? "pointer" : "default", opacity: size ? 1 : 0.4 }}>
            A
          </button>
        );
      })}
    </div>
  );
}
