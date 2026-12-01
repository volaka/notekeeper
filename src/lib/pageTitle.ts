import { fetch } from "@tauri-apps/plugin-http";

const MAX_BYTES = 256 * 1024; // the title is near the top: never read a whole page
const TIMEOUT_MS = 8000;

function clean(raw: string): string | null {
  // decode entities (&amp; ...) without running anything
  const text = (new DOMParser().parseFromString(raw, "text/html").documentElement.textContent ?? "").replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.length > 80 ? text.slice(0, 79).trimEnd() + "…" : text;
}

export function titleFromHtml(html: string): string | null {
  const og = /<meta[^>]+property=["']og:title["'][^>]*content=["']([^"']+)["']/i.exec(html) ?? /<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:title["']/i.exec(html);
  if (og) return clean(og[1]);
  const t = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return t ? clean(t[1]) : null;
}

// The page title of a web address; null when the page has none or is not a web page. Throws when it can't be reached.
export async function fetchPageTitle(url: string): Promise<string | null> {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: ctl.signal, headers: { Accept: "text/html" } });
    if (!res.ok) throw new Error(`the site answered HTTP ${res.status}`);
    if (!(res.headers.get("content-type") ?? "").toLowerCase().includes("html") || !res.body) return null;
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let html = "";
    let bytes = 0;
    while (bytes < MAX_BYTES) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      html += decoder.decode(value, { stream: true });
      if (/<\/title>/i.test(html) && /<\/head>/i.test(html)) break; // enough: og:title lives in <head>
    }
    void reader.cancel().catch(() => {});
    return titleFromHtml(html);
  } catch (e) {
    throw ctl.signal.aborted ? new Error("the site took too long to answer") : e;
  } finally {
    clearTimeout(timer);
  }
}
