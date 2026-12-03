# Notekeeper

A desktop markdown note-taking app built with [Tauri 2](https://tauri.app), React and [TipTap](https://tiptap.dev). Notes are plain `.md` files (with optional YAML frontmatter for labels and icons) in a folder you choose, so they stay yours.

## Features

- WYSIWYG markdown editor with tables, task lists and images, plus a raw markdown toggle (Cmd/Ctrl+/)
- Folders, rename (F2), drag-and-drop move, and a hidden `.trash` folder with optional auto-empty
- Labels with a registry, rename and customizable colors; pinned notes and note icons
- `@` note links with preview cards, a backlinks panel, and links that are rewritten when a note or folder is renamed or moved
- Web links shown as chips; page titles are fetched online (can be turned off in Settings)
- Attachments and an attachment viewer
- Tabs (Ctrl+Tab to cycle) and a quick switcher (Cmd/Ctrl+O or P)
- Sidebar search (Cmd/Ctrl+K or F) and sorting by name or modified date
- Settings: dark/light theme, indigo/teal/rose palette, text size, editor width, autosave delay, spellcheck, default sort
- Export a note as self-contained HTML, print/save as PDF, or back up the whole notes folder as a zip (trash excluded)

Keyboard: Cmd/Ctrl+N new note, Cmd/Ctrl+O/P quick switcher, Cmd/Ctrl+K/F search, F2 rename.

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

## Project layout

- `src/` – React UI (editor, sidebar, tabs, dialogs)
- `src/lib/` – notes, labels, links, search, export and filesystem helpers (with tests)
- `src-tauri/` – Tauri (Rust) shell, capabilities and configuration
