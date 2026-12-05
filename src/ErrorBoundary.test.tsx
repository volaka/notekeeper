// @vitest-environment jsdom
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ErrorBoundary from "./ErrorBoundary";
import { holdUnsaved, releaseUnsaved, unsavedNotes } from "./lib/unsaved";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let box: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {}); // React reports the thrown error
  box = document.body.appendChild(document.createElement("div"));
  root = createRoot(box, { onCaughtError: () => {} });
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
  unsavedNotes().forEach((n) => releaseUnsaved(n.path));
  vi.restoreAllMocks();
});

function Broken(): never {
  throw new Error("kaboom in the sidebar");
}
const show = (node: React.ReactNode, reload = () => {}) => act(() => root.render(<ErrorBoundary reload={reload}>{node}</ErrorBoundary>));
const button = (label: string) => [...box.querySelectorAll("button")].find((b) => b.textContent === label)!;

describe("error screen", () => {
  it("shows the app while nothing is wrong", () => {
    show(<p>all good</p>);
    expect(box.textContent).toBe("all good");
  });

  it("replaces a crashed app with the error and a way to reload", () => {
    const reload = vi.fn();
    show(<Broken />, reload);
    expect(box.querySelector("[role=alert]")!.textContent).toContain("Something went wrong");
    expect(box.textContent).toContain("kaboom in the sidebar");
    act(() => button("Reload").click());
    expect(reload).toHaveBeenCalledOnce();
  });

  it("offers the text that never reached the disk, with a copy button", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    holdUnsaved("/notes/Garden plan.md", "mend the fence");
    show(<Broken />);
    expect(box.textContent).toContain("/notes/Garden plan.md");
    expect(box.querySelector("textarea")!.value).toBe("mend the fence");
    await act(async () => button("Copy text").click());
    expect(writeText).toHaveBeenCalledWith("mend the fence");
    expect(button("Copied")).toBeDefined();
  });

  it("drops a note from the screen once the save that was still running finishes", () => {
    holdUnsaved("/notes/a.md", "draft");
    show(<Broken />);
    act(() => releaseUnsaved("/notes/a.md"));
    expect(box.querySelector("textarea")).toBeNull();
    expect(box.textContent).toContain("No unsaved text");
  });

  it("lets the crashed screens clean up, which is where the editor saves", () => {
    const cleanup = vi.fn();
    function Saver() {
      useEffect(() => cleanup, []);
      return null;
    }
    function Later({ broken }: { broken: boolean }) {
      return broken ? <Broken /> : null;
    }
    show([<Saver key="s" />, <Later key="l" broken={false} />]);
    show([<Saver key="s" />, <Later key="l" broken />]);
    expect(cleanup).toHaveBeenCalledOnce();
  });
});
