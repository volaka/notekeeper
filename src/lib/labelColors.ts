export const LABEL_COLORS = [
  { id: "red", name: "Red", rgb: "224, 108, 108" },
  { id: "orange", name: "Orange", rgb: "224, 150, 80" },
  { id: "yellow", name: "Yellow", rgb: "200, 170, 60" },
  { id: "green", name: "Green", rgb: "110, 170, 100" },
  { id: "teal", name: "Teal", rgb: "70, 170, 165" },
  { id: "blue", name: "Blue", rgb: "90, 150, 225" },
  { id: "purple", name: "Purple", rgb: "160, 120, 225" },
  { id: "pink", name: "Pink", rgb: "220, 110, 160" },
] as const;

export type LabelColors = Record<string, string>; // label (full path) -> color id

// A label uses its own color, otherwise the nearest parent's ("work/api" follows "work"). undefined = default look.
export function labelRgb(label: string, colors: LabelColors): string | undefined {
  let l = label;
  while (l) {
    const c = LABEL_COLORS.find((c) => c.id === colors[l]);
    if (c) return c.rgb;
    const i = l.lastIndexOf("/");
    l = i < 0 ? "" : l.slice(0, i);
  }
  return undefined;
}

// inline style that gives an element the label's color (CSS reads --chip-rgb)
export const chipStyle = (label: string, colors: LabelColors) => {
  const rgb = labelRgb(label, colors);
  return rgb ? ({ "--chip-rgb": rgb } as React.CSSProperties) : undefined;
};
