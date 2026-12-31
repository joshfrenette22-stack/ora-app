"use client";

import { TEXT_SIZES, useTheme } from "./ThemeProvider";

/** Smaller and larger text, for every page: a small A and a large one. */
export function TextSizeButtons() {
  const { textSize, setTextSize } = useTheme();
  const at = TEXT_SIZES.indexOf(textSize);
  return (
    <div style={{ display: "flex", gap: 10, flexShrink: 0 }}>
      {([[-1, "Smaller text", 16], [1, "Larger text", 25]] as const).map(([step, label, fontSize]) => {
        const size = TEXT_SIZES[at + step];
        return (
          <button key={label} type="button" className="ib" aria-label={label} disabled={!size} onClick={() => size && setTextSize(size)}
            style={{ fontSize, lineHeight: 1, cursor: size ? "pointer" : "default", opacity: size ? 1 : 0.4 }}>
            A
          </button>
        );
      })}
    </div>
  );
}
