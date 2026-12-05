import { beforeEach, describe, expect, it, vi } from "vitest";

// the disk, as the Tauri plugins see it
const disk = new Map<string, string>();
const failing = { read: false, write: false };
vi.mock("@tauri-apps/api/path", () => ({ homeDir: async () => "/home", join: async (...p: string[]) => p.join("/") }));
vi.mock("@tauri-apps/plugin-fs", () => ({
  exists: async (p: string) => disk.has(p),
  mkdir: async () => {},
  readTextFile: async (p: string) => {
    if (failing.read) throw new Error("permission denied");
    return disk.get(p)!;
  },
  writeTextFile: async (p: string, text: string) => {
    if (failing.write) throw new Error("disk full");
    disk.set(p, text);
  },
  rename: async (from: string, to: string) => {
    disk.set(to, disk.get(from)!);
    disk.delete(from);
  },
  remove: async (p: string) => void disk.delete(p),
}));

import { CONFIG_FORMAT, loadConfig, saveConfig } from "./config";

const dir = "/home/.config/notekeeper";
const file = `${dir}/config.json`;

beforeEach(() => {
  disk.clear();
  failing.read = failing.write = false;
});

describe("the settings file", () => {
  it("is reported as absent on a first start", async () => {
    expect(await loadConfig()).toEqual({ kind: "none" });
  });

  it("is written with its format version and read back", async () => {
    await saveConfig({ notesPath: "/notes", palette: "forest" });
    expect(JSON.parse(disk.get(file)!).formatVersion).toBe(CONFIG_FORMAT);
    expect(await loadConfig()).toMatchObject({ kind: "ok", config: { notesPath: "/notes", palette: "forest" } });
  });

  it("without a version, as written up to 0.2.0, is read normally", async () => {
    disk.set(file, '{"notesPath":"/notes","theme":"light"}');
    expect(await loadConfig()).toMatchObject({ kind: "ok", config: { notesPath: "/notes", theme: "light" } });
  });

  it.each([
    ["cut off", '{"notesPath":"/no'],
    ["not an object", "[1,2]"],
    ["empty", ""],
    ["missing the notes folder", '{"theme":"light"}'],
  ])("that is %s is copied aside before anything can replace it", async (_name, text) => {
    disk.set(file, text);
    expect(await loadConfig()).toEqual({ kind: "damaged", backup: `${dir}/config.damaged.json` });
    expect(disk.get(`${dir}/config.damaged.json`)).toBe(text);
    expect(disk.get(file)).toBe(text);
  });

  it("keeps earlier damaged copies, and does not pile up copies of the same one", async () => {
    disk.set(file, "first");
    await loadConfig();
    await loadConfig();
    disk.set(file, "second");
    expect(await loadConfig()).toEqual({ kind: "damaged", backup: `${dir}/config.damaged-2.json` });
    expect(disk.get(`${dir}/config.damaged.json`)).toBe("first");
    expect([...disk.keys()].filter((p) => p.includes("damaged"))).toHaveLength(2);
  });

  it("from a newer Notekeeper is left alone", async () => {
    const text = JSON.stringify({ formatVersion: CONFIG_FORMAT + 1, notesPath: "/notes" });
    disk.set(file, text);
    expect(await loadConfig()).toEqual({ kind: "newer" });
    expect([...disk.entries()]).toEqual([[file, text]]);
  });

  it("is an error, not a fresh start, when it cannot be read", async () => {
    disk.set(file, '{"notesPath":"/notes"}');
    failing.read = true;
    await expect(loadConfig()).rejects.toThrow("permission denied");
  });

  it("is an error, not a fresh start, when a damaged one cannot be copied", async () => {
    disk.set(file, "garbage");
    failing.write = true;
    await expect(loadConfig()).rejects.toThrow("disk full");
    expect(disk.get(file)).toBe("garbage");
  });
});
