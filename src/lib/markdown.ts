// Markdown the formatted editor can't keep exactly as written: raw HTML, footnotes, reference-style links.
// Saving such a note from the formatted editor would rewrite it, so the app opens it in the raw view instead.
export function editorWouldRewrite(body: string): boolean {
  const text = body
    .replace(/^(```|~~~)[\s\S]*?^\1/gm, "") // fenced code
    .replace(/`[^`\n]*`/g, ""); // inline code
  return (
    /<\/?[a-zA-Z][^>\n]*>/.test(text) || // an HTML tag, or an <https://...> link
    text.includes("<!--") ||
    /\[\^[^\]\s]+\]/.test(text) || // footnote
    /^ {0,3}\[[^\]\n]+\]:\s*\S/m.test(text) // reference-style link definition
  );
}
