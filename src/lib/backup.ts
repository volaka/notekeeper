import { join } from "@tauri-apps/api/path";
import { save } from "@tauri-apps/plugin-dialog";
import { readDir, readFile, writeFile } from "@tauri-apps/plugin-fs";
import { zipSync, type Zippable } from "fflate";
import { TRASH } from "./fsops";
import { HISTORY } from "./history";

const ALREADY_COMPRESSED = /\.(png|jpe?g|gif|webp|avif|zip)$/i;

async function collect(dir: string, prefix: string, files: Zippable, root: string): Promise<void> {
  for (const e of await readDir(dir)) {
    if (dir === root && (e.name === TRASH || e.name === HISTORY)) continue; // the trash and the version history are not part of the backup
    const path = await join(dir, e.name);
    const name = prefix + e.name;
    if (e.isDirectory) await collect(path, name + "/", files, root);
    else if (e.isFile) files[name] = [await readFile(path), { level: ALREADY_COMPRESSED.test(e.name) ? 0 : 6 }];
  }
}

// Zips the whole notes folder (notes, images, folders; not the trash). Returns the zip path, or null when cancelled.
export async function exportNotesZip(root: string): Promise<string | null> {
  const folderName = root.split(/[\\/]/).filter(Boolean).pop() ?? "Notes";
  const day = new Date().toISOString().slice(0, 10);
  const target = await save({ defaultPath: `${folderName}-backup-${day}.zip`, filters: [{ name: "Zip", extensions: ["zip"] }] });
  if (!target) return null;
  const files: Zippable = {};
  await collect(root, `${folderName}/`, files, root);
  await writeFile(target, zipSync(files));
  return target;
}
