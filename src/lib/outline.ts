export type Heading = { level: number; text: string; index: number }; // index = position among the headings of the note

type JsonNode = { type?: string; text?: string; attrs?: { level?: number }; content?: JsonNode[] };

const textOf = (n: JsonNode): string => (n.type === "text" ? (n.text ?? "") : (n.content ?? []).map(textOf).join(""));

// Headings (H1-H6) of a TipTap document, in order. Empty headings are kept (so `index` matches the document).
export function headingsOf(doc: JsonNode): Heading[] {
  const out: Heading[] = [];
  const walk = (n: JsonNode) => {
    if (n.type === "heading") {
      const level = Math.min(6, Math.max(1, Number(n.attrs?.level) || 1));
      out.push({ level, text: textOf(n).trim(), index: out.length });
    } else {
      (n.content ?? []).forEach(walk);
    }
  };
  walk(doc);
  return out;
}

// The heading to highlight: the last one whose top edge is at or above `line`; the first one if none is.
export function activeHeading(tops: number[], line: number): number {
  let active = 0;
  tops.forEach((t, i) => {
    if (t <= line) active = i;
  });
  return active;
}
