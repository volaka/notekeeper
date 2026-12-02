// Attachments are ordinary markdown links into a "<note>.assets" folder.
export const isAttachmentHref = (href: string) => !/^[a-z][a-z0-9+.-]*:/i.test(href) && /\.assets\//i.test(href);

export const isPdfHref = (href: string) => /\.pdf$/i.test(href);

// A file name that is safe to create: no path separators, control characters or leading dots.
export function safeFileName(raw: string): string {
  const clean = raw.replace(/[\\/:\u0000-\u001f]/g, "-").replace(/^[.\s]+/, "").trim();
  return clean || "file";
}

// "(" and ")" are encoded too: they would end a markdown link early.
export const encodeFileName = (name: string) => encodeURIComponent(name).replace(/\(/g, "%28").replace(/\)/g, "%29");

// "report.pdf" -> "report 2.pdf"
export function numberedName(name: string, i: number): string {
  if (i < 2) return name;
  const dot = name.lastIndexOf(".");
  return dot > 0 ? `${name.slice(0, dot)} ${i}${name.slice(dot)}` : `${name} ${i}`;
}
