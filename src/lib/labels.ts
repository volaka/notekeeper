import type { TreeNode } from "./notes";

export type NoteNode = Extract<TreeNode, { kind: "note" }>;
export type LabelNode = { name: string; full: string; children: LabelNode[] };

export function normalizeLabel(raw: string): string {
  return raw
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean)
    .join("/");
}

export function flattenNotes(tree: TreeNode[]): NoteNode[] {
  return tree.flatMap((n) => (n.kind === "note" ? [n] : flattenNotes(n.children)));
}

export function collectLabels(tree: TreeNode[]): string[] {
  const all = new Set<string>();
  for (const n of flattenNotes(tree)) n.labels.forEach((l) => all.add(l));
  return [...all].sort((a, b) => a.localeCompare(b));
}

// "work/api" also creates the parent node "work"
export function buildLabelTree(labels: string[]): LabelNode[] {
  const root: LabelNode = { name: "", full: "", children: [] };
  for (const label of labels) {
    let cur = root;
    let full = "";
    for (const part of label.split("/")) {
      full = full ? `${full}/${part}` : part;
      let next = cur.children.find((c) => c.name === part);
      if (!next) {
        next = { name: part, full, children: [] };
        cur.children.push(next);
      }
      cur = next;
    }
  }
  const sort = (nodes: LabelNode[]) => {
    nodes.sort((a, b) => a.name.localeCompare(b.name));
    nodes.forEach((n) => sort(n.children));
  };
  sort(root.children);
  return root.children;
}

// filtering by "work" also matches "work/api"
export function matchesLabel(noteLabels: string[], filter: string): boolean {
  return noteLabels.some((l) => l === filter || l.startsWith(filter + "/"));
}
