import { join } from "@tauri-apps/api/path";
import { exists, mkdir, readFile, stat, writeFile } from "@tauri-apps/plugin-fs";

// Images of "My note.md" live next to it in "My note.assets/".
export const noteDirOf = (notePath: string) => notePath.replace(/[\\/][^\\/]*$/, "");
export const noteBaseOf = (notePath: string) => (notePath.split(/[\\/]/).pop() ?? notePath).replace(/\.md$/i, "");
export const assetsFolderName = (noteName: string) => `${noteName}.assets`;

const MIME: Record<string, string> = {
  png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif",
  webp: "image/webp", svg: "image/svg+xml", avif: "image/avif", bmp: "image/bmp",
};

function extOf(file: File): string {
  const fromName = file.name.split(".").pop()?.toLowerCase();
  if (fromName && MIME[fromName]) return fromName;
  const fromType = file.type.split("/")[1]?.replace("jpeg", "jpg").replace("svg+xml", "svg");
  return fromType && MIME[fromType] ? fromType : "png";
}

// Saves the image next to the note and returns the markdown src (relative to the note, URL-encoded).
export async function saveImage(notePath: string, file: File): Promise<string> {
  const folder = assetsFolderName(noteBaseOf(notePath));
  const dir = await join(noteDirOf(notePath), folder);
  await mkdir(dir, { recursive: true });
  const ext = extOf(file);
  for (let i = 0; ; i++) {
    const fileName = `image-${Date.now()}${i ? `-${i}` : ""}.${ext}`;
    const path = await join(dir, fileName);
    if (!(await exists(path))) {
      await writeFile(path, new Uint8Array(await file.arrayBuffer()));
      return `${encodeURIComponent(folder)}/${fileName}`;
    }
  }
}

const urlCache = new Map<string, { mtime: number; url: string }>(); // per file, valid while its modified time is the same

// The webview can't load files from disk by relative path, so read the bytes and show them as a blob URL.
export async function resolveImageSrc(noteDir: string, src: string): Promise<string> {
  if (/^(https?:|data:|blob:)/i.test(src)) return src;
  const parts = src.split("/").map((s) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  });
  if (src.startsWith("/") || parts.includes("..")) throw new Error("Unsupported image path");
  const abs = await join(noteDir, ...parts);
  const mtime = (await stat(abs)).mtime?.getTime() ?? 0;
  const cached = urlCache.get(abs);
  if (cached && cached.mtime === mtime) return cached.url;
  const bytes = await readFile(abs);
  const ext = abs.split(".").pop()?.toLowerCase() ?? "";
  const url = URL.createObjectURL(new Blob([bytes as unknown as BlobPart], { type: MIME[ext] ?? "application/octet-stream" }));
  urlCache.set(abs, { mtime, url });
  return url;
}
