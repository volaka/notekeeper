import { describe, expect, it } from "vitest";
import { isImageFile, nameForFile, pastedImageName } from "./pasteFiles";

const d = new Date(2026, 11, 4, 10, 15, 30);

describe("pasteFiles", () => {
  it("names pasted images", () => {
    expect(pastedImageName(d, "image/png")).toBe("Pasted image 2026-12-04 10-15-30.png");
    expect(pastedImageName(d, "image/jpeg")).toBe("Pasted image 2026-12-04 10-15-30.jpg");
    expect(pastedImageName(d, "image/svg+xml")).toMatch(/\.svg$/);
  });
  it("detects images by type or extension", () => {
    expect(isImageFile({ name: "a.bin", type: "image/webp" })).toBe(true);
    expect(isImageFile({ name: "a.PNG", type: "" })).toBe(true);
    expect(isImageFile({ name: "a.pdf", type: "application/pdf" })).toBe(false);
    expect(isImageFile({ name: "a.txt", type: "" })).toBe(false);
  });
  it("renames only generic pasted images", () => {
    expect(nameForFile({ name: "image.png", type: "image/png" }, d, true)).toBe("Pasted image 2026-12-04 10-15-30.png");
    expect(nameForFile({ name: "", type: "image/png" }, d, true)).toBe("Pasted image 2026-12-04 10-15-30.png");
    expect(nameForFile({ name: "image.png", type: "image/png" }, d, false)).toBe("image.png");
    expect(nameForFile({ name: "cat.png", type: "image/png" }, d, true)).toBe("cat.png");
  });
});
