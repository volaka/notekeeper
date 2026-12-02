import { describe, expect, it } from "vitest";
import { colorsOf, displayNames, ensureLabel, findId, fullName, isLabelId, parseRegistry, renameLabel, setLabelColor, type Registry } from "./labelRegistry";

const base = () => ensureLabel({}, "work/api");

describe("label registry", () => {
  it("creates a label with its parents, once", () => {
    const { reg, id } = base();
    expect(isLabelId(id)).toBe(true);
    expect(Object.keys(reg)).toHaveLength(2);
    expect(fullName(reg, id)).toBe("work/api");
    expect(ensureLabel(reg, "work/api").reg).toBe(reg);
  });

  it("renames a parent; sub-labels and colors follow", () => {
    const { reg, id } = base();
    const next = renameLabel(setLabelColor(reg, "work", "blue"), "work", "job");
    expect(fullName(next, id)).toBe("job/api");
    expect(colorsOf(next)).toEqual({ job: "blue" });
  });

  it("moves a label to another parent or to the top level", () => {
    const { reg, id } = base();
    expect(fullName(renameLabel(reg, "work/api", "home/api"), id)).toBe("home/api");
    expect(fullName(renameLabel(reg, "work/api", "api"), id)).toBe("api");
  });

  it("refuses a name in use and a move under itself", () => {
    const { reg } = ensureLabel(base().reg, "home");
    expect(() => renameLabel(reg, "work", "home")).toThrow("already exists");
    expect(() => renameLabel(reg, "work", "work/old")).toThrow("under itself");
  });

  it("shows plain names, hides unknown IDs and drops duplicates", () => {
    const { reg, id } = base();
    expect(displayNames(reg, [id, "work/api", "ideas", "lbl_00000000"])).toEqual(["work/api", "ideas"]);
    expect(findId(reg, "nope")).toBeUndefined();
  });

  it("survives labels that are each other's parent", () => {
    const reg: Registry = { lbl_aaaaaaaa: { name: "a", parent: "lbl_bbbbbbbb" }, lbl_bbbbbbbb: { name: "b", parent: "lbl_aaaaaaaa" } };
    expect(fullName(reg, "lbl_aaaaaaaa")).toBe("b/a");
  });

  it("rejects a damaged file", () => {
    expect(() => parseRegistry("{oops")).toThrow();
    expect(() => parseRegistry("[]")).toThrow();
    expect(() => parseRegistry('{"lbl_aaaaaaaa":{}}')).toThrow();
  });
});
