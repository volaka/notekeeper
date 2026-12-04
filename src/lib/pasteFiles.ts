import { safeFileName } from "./attachmentNames";

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "webp", "svg", "avif", "bmp"]);
const MIME_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/svg+xml": "svg" };

const extOf = (name: string) => (name.includes(".") ? name.split(".").pop()!.toLowerCase() : "");

// Image by MIME type, or by extension when the type is missing (common for dropped files).
export function isImageFile(f: { name: string; type: string }): boolean {
  if (f.type) return f.type.startsWith("image/") && f.type !== "image/tiff";
  return IMAGE_EXTS.has(extOf(f.name));
}

const pad = (n: number) => String(n).padStart(2, "0");

// "Pasted image 2026-12-04 10-15-30.png"
export function pastedImageName(date: Date, type: string): string {
  const sub = type.split("/")[1];
  const ext = MIME_EXT[type] ?? (sub && /^[a-z0-9]+$/i.test(sub) ? sub.toLowerCase() : "png");
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}-${pad(date.getMinutes())}-${pad(date.getSeconds())}`;
  return `Pasted image ${stamp}.${ext}`;
}

// Clipboard screenshots arrive as a generic "image.png" (or with no name): give them a dated name.
// Anything with a real name keeps it.
export function nameForFile(f: { name: string; type: string }, date: Date, pasted: boolean): string {
  const generic = !f.name || /^image\.\w+$/i.test(f.name);
  if (pasted && generic && isImageFile(f)) return pastedImageName(date, f.type || "image/png");
  return safeFileName(f.name);
}
