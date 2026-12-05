# Notekeeper

A desktop markdown note-taking app built with [Tauri 2](https://tauri.app), React and [TipTap](https://tiptap.dev). Notes are plain `.md` files (with optional YAML frontmatter for labels and icons) in a folder you choose, so they stay yours.

**User documentation:** <https://volaka.github.io/notekeeper/> (source in [`docs/`](docs/index.md))

## Install

On macOS, with [Homebrew](https://brew.sh):

```sh
brew install volaka/tap/notekeeper
notekeeper
```

## Features

- WYSIWYG markdown editor with tables, task lists and images, plus a raw markdown toggle (Cmd/Ctrl+/)
- Folders, rename (F2), drag-and-drop move, and a hidden `.trash` folder with optional auto-empty
- Labels with a registry, rename and customizable colors; pinned notes and note icons
- `@` note links with preview cards, a backlinks panel, and links that are rewritten when a note or folder is renamed or moved
- Web links shown as chips; page titles can be fetched online (off by default; turn it on in Settings)
- Attachments and an attachment viewer
- Tabs (Ctrl+Tab to cycle) and a quick switcher (Cmd/Ctrl+O or P)
- Sidebar search (Cmd/Ctrl+K or F) and sorting by name or modified date
- Settings: dark/light theme, indigo/teal/rose/forest palette, text size, editor width, autosave delay, spellcheck, default sort
- Export a note as self-contained HTML, print/save as PDF, or back up the whole notes folder as a zip (trash excluded)
- Notes changed outside the app (another editor, sync) are picked up: the sidebar refreshes, an unchanged note reloads, and an edited one shows a "changed on disk" banner instead of being overwritten
- Daily notes (`Daily/YYYY-MM-DD.md`, with a date picker for other days) and templates from a `Templates/` folder with `{{title}}`, `{{date}}`, `{{time}}` and `{{datetime}}` placeholders; both folders are configurable
- Outline panel of the note's headings, with click-to-jump and the current heading highlighted
- Code blocks with syntax highlighting, a language picker and a copy button (kept in HTML export)
- Version history: snapshots in a hidden `.history` folder (interval and count configurable), a diff view and restore
- Search syntax: `"exact phrase"`, `-word`, `label:x`, `folder:x`; matches are highlighted in the opened note. Find & replace inside a note
- Command palette for every action
- Unlinked mentions: the backlinks panel lists notes that mention this note's name without linking it, with one-click linking
- Tasks view: open `- [ ]` items from all notes, grouped by note, label or due date, and checkable in place
- Paste screenshots and drop files into a note: images are shown inline, other files become attachments

Keyboard:

| Shortcut | Action |
|---|---|
| Cmd/Ctrl+N | New note |
| Cmd/Ctrl+Shift+N | New note from template |
| Cmd/Ctrl+D | Today's daily note |
| Cmd/Ctrl+O or P | Quick switcher |
| Cmd/Ctrl+Shift+P | Command palette |
| Cmd/Ctrl+K | Search notes (also Cmd/Ctrl+F when no note is open) |
| Cmd/Ctrl+F | Find & replace in the open note |
| Cmd/Ctrl+Shift+O | Toggle outline |
| Cmd/Ctrl+Shift+T | Tasks view |
| Cmd/Ctrl+/ | Raw markdown |
| Ctrl+Tab | Next tab |
| F2 | Rename |

App settings are stored in `~/.config/notekeeper/config.json`.

## Development

Requirements: Node >= 22.12, a Rust toolchain, and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS. `mise.toml` pins Node 26 and Rust 1.100.1 if you use [mise](https://mise.jdx.dev).

```sh
npm install
npm run tauri dev     # run the desktop app
npm run dev           # frontend only (Vite, port 1420); native file access needs the Tauri shell
npm run build         # type-check and build the frontend
npm test              # Vitest unit tests
npm run tauri build   # build a release bundle
```

## Continuous integration

Every push to `main` and every pull request runs the tests, the type check, the web build, the end-to-end tests and `cargo check` (see `.github/workflows/ci.yml`).

### End-to-end tests

```sh
npx playwright install webkit   # once
npm run test:e2e
```

They drive the web app in WebKit, the engine the macOS app uses, with the Tauri side replaced by an in-memory disk (`e2e/tauri-mock.ts`). They don't exercise the Rust code, the real file system or the macOS window. A test fails on any uncaught page error, or when the app calls a Tauri command the mock doesn't implement.

## Releasing

1. Set the new version in `package.json`, `src-tauri/tauri.conf.json` and `src-tauri/Cargo.toml`, refresh the lock files, and commit.
2. Push a matching tag (`git tag -a v0.2.0 -m "Notekeeper 0.2.0" && git push origin v0.2.0`). The Release workflow builds and publishes the app, then the documentation site.
3. When it has finished, run `scripts/update-tap.sh 0.2.0`, then commit and push `homebrew-tap`.

The documentation site is published from tags, so edits to `docs/` on `main` appear with the next release. To publish them sooner, run the **Docs** workflow by hand (`gh workflow run docs.yml`); that publishes everything on `main`, including docs for unreleased features.

The site is built with [Zensical](https://zensical.org). To preview and check it locally:

```sh
python3 -m venv .venv && .venv/bin/pip install -r requirements-docs.txt
.venv/bin/zensical serve
.venv/bin/zensical build --clean --strict && python3 scripts/check-docs.py site
```

## Project layout

- `src/` – React UI (editor, sidebar, tabs, dialogs)
- `src/lib/` – notes, labels, links, search, export and filesystem helpers (with tests)
- `src-tauri/` – Tauri (Rust) shell, capabilities and configuration

## License

[MIT](LICENSE)
