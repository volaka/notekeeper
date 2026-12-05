import { describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS, PALETTE_IDS, settingsFrom } from "./config";

describe("color palette setting", () => {
  it("keeps every palette the app offers, including Paper & forest", () => {
    expect(PALETTE_IDS).toContain("forest");
    for (const palette of PALETTE_IDS) expect(settingsFrom({ palette }).palette).toBe(palette);
  });
  it("falls back to the default for an unknown palette", () => {
    expect(settingsFrom({ palette: "neon" }).palette).toBe(DEFAULT_SETTINGS.palette);
  });
});
