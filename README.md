# Notekeeper

A desktop markdown note-taking app built with [Tauri](https://tauri.app), React and [TipTap](https://tiptap.dev). Notes are plain `.md` files in a folder you choose, so they stay yours.

## Features

- WYSIWYG markdown editor with tables, images and a raw markdown toggle
- Folders, rename, drag-and-drop move, and a hidden `.trash` for deleted notes
- Labels with customizable colors, plus pinned notes and note icons
- `@` note links with preview cards, backlinks panel, and links that update on rename/move
- Web links with fetched page titles
- Attachments
- Tabs and a quick switcher (Cmd/Ctrl+O or P)
- Search across notes
- Themes, settings window, word count
- Export and PDF output

## Development

Requirements: Node >= 22.12, Rust toolchain, and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your OS.

```sh
npm install
npm run tauri dev     # run the desktop app
npm run dev           # frontend only (Vite)
npm test              # run tests (Vitest)
npm run tauri build   # build a release bundle
```

## Project layout

- `src/` – React UI (editor, sidebar, tabs, dialogs) and `src/lib/` helpers
- `src-tauri/` – Tauri (Rust) shell and configuration
