import { save } from "@tauri-apps/plugin-dialog";
import { writeTextFile } from "@tauri-apps/plugin-fs";
import type { Editor } from "@tiptap/react";
import { resolveImageSrc } from "./assets";
import { highlightToHtml } from "./codeBlock";

const CSS = `body{max-width:760px;margin:40px auto;padding:0 24px;font:16px/1.7 -apple-system,system-ui,sans-serif;color:#222}
img{max-width:100%}pre,code{background:#f1f1ee;border-radius:4px}code{padding:1px 5px}pre{padding:12px;overflow:auto}pre code{padding:0}
blockquote{margin-left:0;padding-left:14px;border-left:3px solid #ccc;color:#555}
table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px 10px}th{background:#f1f1ee}
ul[data-type=taskList]{list-style:none;padding-left:4px}ul[data-type=taskList] li{display:flex;gap:8px}
.hljs-comment,.hljs-quote{color:#6a737d;font-style:italic}.hljs-keyword,.hljs-selector-tag,.hljs-literal,.hljs-doctag{color:#8b3fb8}
.hljs-string,.hljs-regexp{color:#3f6b1c}.hljs-number,.hljs-symbol,.hljs-bullet{color:#a8580c}.hljs-title,.hljs-section{color:#1f5fbf}
.hljs-type,.hljs-built_in{color:#8a6200}.hljs-attr,.hljs-attribute,.hljs-name,.hljs-variable,.hljs-template-variable,.hljs-selector-class,.hljs-selector-id{color:#0f6f6b}
.hljs-meta,.hljs-params{color:#555a61}.hljs-addition{color:#2e7d32}.hljs-deletion{color:#b3261e}.hljs-emphasis{font-style:italic}.hljs-strong{font-weight:bold}`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

async function toDataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return await new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

// Saves the note as one self-contained HTML file (images embedded). Returns the path, or null when cancelled.
export async function exportHtml(editor: Editor, noteDir: string, title: string): Promise<string | null> {
  const path = await save({ defaultPath: `${title}.html`, filters: [{ name: "HTML", extensions: ["html"] }] });
  if (!path) return null;
  const doc = new DOMParser().parseFromString(editor.getHTML(), "text/html");
  for (const code of Array.from(doc.querySelectorAll("pre code[class*=language-]"))) {
    const lang = /language-(\S+)/.exec(code.className)?.[1] ?? null;
    const html = highlightToHtml(code.textContent ?? "", lang);
    if (html !== null) code.innerHTML = html;
  }
  for (const img of Array.from(doc.querySelectorAll("img"))) {
    const src = img.getAttribute("src") ?? "";
    if (!src || src.startsWith("data:")) continue;
    try {
      img.setAttribute("src", await toDataUrl(await resolveImageSrc(noteDir, src)));
    } catch {
      /* keep the original src: a broken image is better than a failed export */
    }
  }
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)}</title><style>${CSS}</style></head><body>${doc.body.innerHTML}</body></html>`;
  await writeTextFile(path, html);
  return path;
}
