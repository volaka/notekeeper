#!/usr/bin/env python3
"""Check a built documentation site against the Markdown sources and the old URLs."""

import pathlib
import re
import sys
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
FIXTURE = ROOT / "scripts/fixtures/old-docs-anchors.txt"
VOID = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"}


class Page(HTMLParser):
    """Collects every id, and the text and block counts inside <article>."""

    def __init__(self, text):
        super().__init__()
        self.ids, self.text, self.depth = set(), [], 0
        self.counts = {"li": 0, "nested": 0, "table": 0, "pre": 0}
        self.items = 0
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        ident = dict(attrs).get("id")
        if ident:
            self.ids.add(ident)
        if tag == "article":
            self.depth += 1
        elif self.depth and tag in self.counts:
            self.counts[tag] += 1
            if tag == "li":
                self.counts["nested"] += bool(self.items)
                self.items += 1

    def handle_endtag(self, tag):
        if tag == "article":
            self.depth -= 1
        elif self.depth and tag == "li":
            self.items -= 1

    def handle_data(self, data):
        if self.depth:
            self.text.append(data)


def source_counts(markdown):
    """Count list items, tables and fenced blocks in a Markdown source."""
    counts = {"li": 0, "nested": 0, "table": 0, "pre": 0}
    fence = None
    body = re.sub(r"\A---\n.*?\n---\n", "", markdown, flags=re.S)
    for line in body.splitlines():
        stripped = line.strip()
        marker = re.match(r"(`{3,}|~{3,})", stripped)
        if fence:
            if marker and stripped.startswith(fence) and stripped.strip(fence[0]) == "":
                fence = None
        elif marker:
            fence = marker.group(1)
            counts["pre"] += 1
        elif re.match(r"([-*+]|\d+\.)\s+\S", stripped):
            counts["li"] += 1
            counts["nested"] += line[0].isspace()
        elif re.fullmatch(r"\|?(\s*:?-+:?\s*\|)+(\s*:?-+:?\s*)?", stripped):
            counts["table"] += 1
    return counts


def main(site):
    errors = []
    pages = {}
    for source in sorted(DOCS.rglob("*.md")):
        relative = source.relative_to(DOCS)
        if "superpowers" in relative.parts:
            continue
        name = relative.with_suffix(".html").as_posix()
        built = site / name
        if not built.is_file():
            errors.append(f"missing page: {name}")
            continue
        page = pages[name] = Page(built.read_text(encoding="utf-8"))
        text = "".join(page.text)
        for leftover in ("{% raw %}", "{% endraw %}", "{: .", "!!! "):
            if leftover in text:
                errors.append(f"{name}: leftover {leftover!r}")
        expected = source_counts(source.read_text(encoding="utf-8"))
        if page.counts != expected:
            errors.append(f"{name}: rendered {page.counts}, source has {expected}")
        if name == "how-to/daily-notes-and-templates.html":
            for placeholder in ("{{title}}", "{{date}}"):
                if placeholder not in text:
                    errors.append(f"{name}: {placeholder} is not shown")
    for line in FIXTURE.read_text(encoding="utf-8").split():
        name, _, anchor = line.partition("#")
        if name not in pages:
            errors.append(f"old URL gone: {name}")
        elif anchor and anchor not in pages[name].ids:
            errors.append(f"old anchor gone: {line}")
    errors += [f"internal page published: {p.relative_to(site)}" for p in site.rglob("*superpowers*")]
    for error in dict.fromkeys(errors):
        print(error)
    print(f"{len(pages)} pages checked, {len(set(errors))} problems")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main(pathlib.Path(sys.argv[1])))
