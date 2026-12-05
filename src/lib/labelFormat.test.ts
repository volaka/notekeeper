import { describe, expect, it } from "vitest";
import { parseRegistry } from "./labelRegistry";

const label = { name: "work" };

describe("labels.json format version", () => {
  it("reads a file without a number as format 1", () => {
    expect(parseRegistry(JSON.stringify({ lbl_00000001: label }))).toEqual({ lbl_00000001: label });
  });
  it("accepts an explicit 1 and does not mistake it for a label", () => {
    expect(parseRegistry(JSON.stringify({ formatVersion: 1, lbl_00000001: label }))).toEqual({ lbl_00000001: label });
  });
  it("refuses a newer format with a message that says what to do", () => {
    expect(() => parseRegistry(JSON.stringify({ formatVersion: 2, labels: [] }))).toThrow("newer Notekeeper");
  });
});
