import { join } from "@tauri-apps/api/path";
import { exists, mkdir, readTextFile, remove, writeFile } from "@tauri-apps/plugin-fs";
import { assetsFolderName, noteBaseOf, noteDirOf } from "./assets";
import { encodeFileName, numberedName, safeFileName } from "./attachmentNames";

// Copies the file into the note's assets folder, keeping its name. Returns the link to put in the note.
export async function saveAttachment(notePath: string, file: File): Promise<{ name: string; href: string }> {
  const bytes = new Uint8Array(await file.arrayBuffer()); // first: a dropped folder fails here, before anything is created
  const folder = assetsFolderName(noteBaseOf(notePath));
  const dir = await join(noteDirOf(notePath), folder);
  await mkdir(dir, { recursive: true });
  const wanted = safeFileName(file.name);
  for (let i = 1; ; i++) {
    const name = numberedName(wanted, i);
    const path = await join(dir, name);
    if (!(await exists(path))) {
      await writeFile(path, bytes);
      return { name, href: `${encodeURIComponent(folder)}/${encodeFileName(name)}` };
    }
  }
}

// Deletes an attached file for good, unless a note still links to it. False = still in use.
export async function deleteAttachment(abs: string, href: string, notePaths: string[]): Promise<boolean> {
  const tail = href.replace(/^(\.\.?\/)+/, "");
  for (const note of notePaths) {
    if ((await readTextFile(note)).includes(tail)) return false; // an unreadable note throws: nothing is deleted
  }
  if (await exists(abs)) await remove(abs);
  return true;
}
