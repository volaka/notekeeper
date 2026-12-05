---
title: Install Notekeeper
parent: How-to guides
nav_order: 1
---

# Install Notekeeper

There is no prebuilt download yet. You build the app once from source.

## Requirements

- [Node.js](https://nodejs.org) 22.12 or newer
- A [Rust toolchain](https://rustup.rs)
- The [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your operating system (on macOS, the Xcode Command Line Tools: `xcode-select --install`)
- Git

If you use [mise](https://mise.jdx.dev), the repository's `mise.toml` pins the Node and Rust versions; run `mise install` inside the folder.

## Build

```sh
git clone https://github.com/volaka/notekeeper.git
cd notekeeper
npm install
npm run tauri build
```

The first build takes a while because Rust dependencies are compiled.

## Install the result

The bundles are written under `src-tauri/target/release/bundle/`. On macOS, copy `Notekeeper.app` from the `macos` folder into **Applications**, or open the disk image in the `dmg` folder.

## Try it without installing

```sh
npm run tauri dev
```

## First start

Click **Choose notes folder** and select an empty folder or one that already holds markdown files. Subfolders are shown as folders and every `.md` file as a note.

{: .note }
If your existing notes have labels written in their headers, Notekeeper offers to convert them. See [Use labels](labels.md#opening-a-folder-that-already-has-labels).

## Update

```sh
git pull
npm install
npm run tauri build
```

Replace the old app with the new one. Your notes and settings are stored outside the app.

## Uninstall

Delete the app. To remove its settings too, delete `~/.config/notekeeper`. Your notes folder is not touched; `labels.json`, `.trash` and `.history` inside it were created by Notekeeper (see [Files and folders](../reference/files.md)).
