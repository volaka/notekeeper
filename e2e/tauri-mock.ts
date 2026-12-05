// Stands in for the Tauri side while the app runs in a normal browser: an in-memory disk and the
// few commands the app calls. A command it does not know is recorded, and the test fails.
//
// installTauri runs inside the page, so it must not use anything from outside its own body.
export type Seed = { files: Record<string, string>; dirs: string[]; home: string };

export type Disk = {
  read(path: string): string | null;
  write(path: string, text: string): void; // a change made by another program
  list(): string[];
  failWrites(fail: boolean): void;
  unknown: string[];
};

export function installTauri(seed: Seed) {
  const encode = (s: string) => new TextEncoder().encode(s);
  const files = new Map<string, { data: Uint8Array; mtime: number }>();
  const dirs = new Set<string>();
  let clock = Date.now() - 60_000;
  const tick = () => (clock = Math.max(clock + 1, Date.now()));
  const parentsOf = (p: string) => {
    const parts = p.split("/");
    return parts.slice(2).map((_, i) => parts.slice(0, i + 2).join("/"));
  };
  const put = (path: string, data: Uint8Array) => {
    parentsOf(path).forEach((d) => dirs.add(d));
    files.set(path, { data, mtime: tick() });
  };
  [seed.home, ...seed.dirs].forEach((d) => [...parentsOf(d), d].forEach((x) => dirs.add(x)));
  for (const [path, text] of Object.entries(seed.files)) put(path, encode(text));

  let failing = false;
  const unknown: string[] = [];
  const disk: Disk = {
    read: (p) => (files.has(p) ? new TextDecoder().decode(files.get(p)!.data) : null),
    write: (p, text) => put(p, encode(text)),
    list: () => [...files.keys()].sort(),
    failWrites: (fail) => void (failing = fail),
    unknown,
  };

  const missing = (p: string): never => {
    throw new Error(`No such file or directory: ${p}`);
  };
  const within = (p: string, dir: string) => p === dir || p.startsWith(dir + "/");
  const childOf = (p: string, dir: string) => p.startsWith(dir + "/") && !p.slice(dir.length + 1).includes("/");
  let id = 1;

  async function invoke(cmd: string, args: any = {}, options?: any): Promise<unknown> {
    switch (cmd) {
      case "plugin:path|resolve_directory":
        return seed.home;
      case "plugin:path|join":
        return args.paths.join("/").replace(/\/+/g, "/");
      case "plugin:path|basename": {
        const name = args.path.split("/").pop() as string;
        return args.ext && name.endsWith(args.ext) ? name.slice(0, -args.ext.length) : name;
      }
      case "plugin:fs|exists":
        return files.has(args.path) || dirs.has(args.path);
      case "plugin:fs|read_dir": {
        if (!dirs.has(args.path)) missing(args.path);
        const entry = (p: string, isDirectory: boolean) => ({ name: p.split("/").pop(), isDirectory, isFile: !isDirectory, isSymlink: false });
        return [
          ...[...dirs].filter((p) => childOf(p, args.path)).map((p) => entry(p, true)),
          ...[...files.keys()].filter((p) => childOf(p, args.path)).map((p) => entry(p, false)),
        ];
      }
      case "plugin:fs|read_text_file":
      case "plugin:fs|read_file":
        return (files.get(args.path) ?? missing(args.path)).data.slice().buffer;
      case "plugin:fs|stat": {
        const f = files.get(args.path);
        if (!f && !dirs.has(args.path)) missing(args.path);
        return { isFile: !!f, isDirectory: !f, isSymlink: false, mtime: f?.mtime ?? clock, birthtime: f?.mtime ?? clock, size: f?.data.length ?? 0 };
      }
      case "plugin:fs|write_text_file":
      case "plugin:fs|write_file": {
        const path = decodeURIComponent(options.headers.path);
        if (failing && path.startsWith(seed.dirs[0])) throw new Error("No space left on device");
        put(path, new Uint8Array(args));
        return;
      }
      case "plugin:fs|mkdir":
        [...parentsOf(args.path), args.path].forEach((d) => dirs.add(d));
        return;
      case "plugin:fs|rename": {
        const { oldPath, newPath } = args;
        if (!files.has(oldPath) && !dirs.has(oldPath)) missing(oldPath);
        for (const p of [...files.keys()].filter((p) => within(p, oldPath))) {
          files.set(newPath + p.slice(oldPath.length), files.get(p)!);
          files.delete(p);
        }
        for (const d of [...dirs].filter((d) => within(d, oldPath))) {
          dirs.delete(d);
          dirs.add(newPath + d.slice(oldPath.length));
        }
        return;
      }
      case "plugin:fs|remove":
        for (const p of [...files.keys()].filter((p) => within(p, args.path))) files.delete(p);
        for (const d of [...dirs].filter((d) => within(d, args.path))) dirs.delete(d);
        return;
      case "plugin:app|version":
        return "0.0.0-e2e";
      case "choose_notes_dir":
        return seed.dirs[0];
      // the folder watcher and window events never fire here; the app also polls
      case "plugin:fs|watch":
      case "plugin:event|listen":
        return id++;
      case "plugin:resources|close":
      case "plugin:event|unlisten":
        return;
      default:
        unknown.push(cmd);
        throw new Error(`e2e: unknown command ${cmd}`);
    }
  }

  const w = window as any;
  w.__disk = disk;
  w.__TAURI_INTERNALS__ = {
    invoke,
    transformCallback: () => id++,
    unregisterCallback() {},
    metadata: { currentWindow: { label: "main" }, currentWebview: { label: "main", windowLabel: "main" } },
  };
  w.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
}
