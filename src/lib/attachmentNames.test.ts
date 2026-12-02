import { describe, expect, it } from "vitest";
import { encodeFileName, isAttachmentHref, isPdfHref, numberedName, safeFileName } from "./attachmentNames";
import { isNoteHref } from "./links";

describe("attachment names", () => {
  it("recognises links into an assets folder", () => {
    expect(isAttachmentHref("My%20note.assets/report.pdf")).toBe(true);
    expect(isAttachmentHref("../Work/A.assets/x.zip")).toBe(true);
    expect(isAttachmentHref("https://example.com/a.assets/x.pdf")).toBe(false);
    expect(isAttachmentHref("Other.md")).toBe(false);
    expect(isPdfHref("A.assets/R.PDF")).toBe(true);
  });

  it("does not treat an attached markdown file as a note link", () => {
    expect(isNoteHref("A.assets/readme.md")).toBe(false);
    expect(isNoteHref("Work/readme.md")).toBe(true);
  });

  it("makes safe, unique, link-friendly names", () => {
    expect(safeFileName("../.secret/a:b.pdf")).toBe("-.secret-a-b.pdf");
    expect(safeFileName("...")).toBe("file");
    expect(encodeFileName("my file (1).pdf")).toBe("my%20file%20%281%29.pdf");
    expect(numberedName("report.pdf", 2)).toBe("report 2.pdf");
    expect(numberedName("Makefile", 3)).toBe("Makefile 3");
  });
});
