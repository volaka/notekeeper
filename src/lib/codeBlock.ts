import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import { common, createLowlight } from "lowlight";

export const lowlight = createLowlight(common);

// Code blocks with syntax highlighting. The fence language ("ts" in ```ts) is kept verbatim in the
// node's `language` attribute, so it round-trips through markdown unchanged.
export const HighlightedCodeBlock = CodeBlockLowlight.configure({ lowlight, defaultLanguage: null });

type Hast = { type: string; value?: string; tagName?: string; properties?: { className?: string[] }; children?: Hast[] };

const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function hastToHtml(n: Hast): string {
  if (n.type === "text") return escHtml(n.value ?? "");
  const inner = (n.children ?? []).map(hastToHtml).join("");
  if (n.type === "element") return `<${n.tagName} class="${(n.properties?.className ?? []).join(" ")}">${inner}</${n.tagName}>`;
  return inner;
}

// Highlighted HTML for a code string (used by the HTML export), or null for an unknown language.
export function highlightToHtml(code: string, language: string | null): string | null {
  if (!language || !lowlight.registered(language)) return null;
  try {
    return hastToHtml(lowlight.highlight(language, code) as unknown as Hast);
  } catch {
    return null;
  }
}

// Languages offered in the picker (all part of lowlight's `common` set).
export const LANGUAGES: { value: string; label: string }[] = [
  { value: "bash", label: "Bash" },
  { value: "c", label: "C" },
  { value: "cpp", label: "C++" },
  { value: "csharp", label: "C#" },
  { value: "css", label: "CSS" },
  { value: "diff", label: "Diff" },
  { value: "go", label: "Go" },
  { value: "xml", label: "HTML / XML" },
  { value: "java", label: "Java" },
  { value: "javascript", label: "JavaScript" },
  { value: "json", label: "JSON" },
  { value: "kotlin", label: "Kotlin" },
  { value: "markdown", label: "Markdown" },
  { value: "php", label: "PHP" },
  { value: "python", label: "Python" },
  { value: "ruby", label: "Ruby" },
  { value: "rust", label: "Rust" },
  { value: "sql", label: "SQL" },
  { value: "swift", label: "Swift" },
  { value: "typescript", label: "TypeScript" },
  { value: "yaml", label: "YAML" },
];
