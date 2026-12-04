import { describe, expect, it } from "vitest";
import { isEmptyQuery, noteMatches, parseQuery } from "./searchQuery";

describe("parseQuery", () => {
  it("splits plain words and lowercases them", () => {
    expect(parseQuery("  Foo   BAR ").terms).toEqual(["foo", "bar"]);
  });
  it("keeps quoted phrases together", () => {
    expect(parseQuery('"Foo bar" baz').terms).toEqual(["foo bar", "baz"]);
  });
  it("takes the rest after an unterminated quote", () => {
    expect(parseQuery('a "b c').terms).toEqual(["a", "b c"]);
  });
  it("ignores empty phrases", () => {
    expect(parseQuery('"" a').terms).toEqual(["a"]);
  });
  it("parses label and folder filters", () => {
    const q = parseQuery("label:Work folder:Projects/API x");
    expect(q.labels).toEqual(["work"]);
    expect(q.folders).toEqual(["projects/api"]);
    expect(q.terms).toEqual(["x"]);
  });
  it("accepts quoted filter values and a # on labels", () => {
    const q = parseQuery('label:"my label" folder:"a b/" label:#todo');
    expect(q.labels).toEqual(["my label", "todo"]);
    expect(q.folders).toEqual(["a b"]);
  });
  it("is case-insensitive about the filter keys", () => {
    expect(parseQuery("LABEL:x").labels).toEqual(["x"]);
  });
  it("ignores empty filters", () => {
    expect(isEmptyQuery(parseQuery("label: folder:"))).toBe(true);
  });
  it("parses exclusions, also of phrases", () => {
    const q = parseQuery('a -b -"c d"');
    expect(q.terms).toEqual(["a"]);
    expect(q.excluded).toEqual(["b", "c d"]);
  });
  it("treats a lone dash and a dash inside a word as plain text", () => {
    expect(parseQuery("a - b").terms).toEqual(["a", "-", "b"]);
    expect(parseQuery("well-known").terms).toEqual(["well-known"]);
  });
  it("is empty for blank input", () => {
    expect(isEmptyQuery(parseQuery("   "))).toBe(true);
    expect(isEmptyQuery(parseQuery("a"))).toBe(false);
  });
});

const note = { name: "Meeting notes", labels: ["Work/API", "todo"], folder: "Projects/Alpha", body: "We discussed the release plan.\nShip it friday." };

describe("noteMatches", () => {
  const m = (q: string, n = note) => noteMatches(parseQuery(q), n);
  it("ANDs words across title, labels and body", () => {
    expect(m("meeting release")).toBe(true);
    expect(m("meeting nothere")).toBe(false);
    expect(m("api")).toBe(true); // label text
  });
  it("matches phrases literally", () => {
    expect(m('"release plan"')).toBe(true);
    expect(m('"plan release"')).toBe(false);
  });
  it("filters by label, including sub-labels", () => {
    expect(m("label:work")).toBe(true);
    expect(m("label:work/api")).toBe(true);
    expect(m("label:api")).toBe(false);
    expect(m("label:todo release")).toBe(true);
    expect(m("label:work label:nope")).toBe(false);
  });
  it("filters by folder prefix, case-insensitively", () => {
    expect(m("folder:projects")).toBe(true);
    expect(m("folder:PROJECTS/alpha")).toBe(true);
    expect(m("folder:alpha")).toBe(false);
    expect(m("folder:projects", { ...note, folder: "" })).toBe(false);
  });
  it("excludes", () => {
    expect(m("release -friday")).toBe(false);
    expect(m("release -monday")).toBe(true);
    expect(m('-"release plan"')).toBe(false);
  });
  it("works with filters only", () => {
    expect(m("label:todo")).toBe(true);
  });
});
