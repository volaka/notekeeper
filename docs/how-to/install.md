---
title: Install Notekeeper
parent: How-to guides
nav_order: 1
---

# Install Notekeeper

On a Mac, install with [Homebrew](https://brew.sh). To change the code, or to use another system, [build from source](#build-from-source).

## Install with Homebrew

```sh
brew install volaka/tap/notekeeper
notekeeper
```

This downloads a prebuilt app that runs on Apple silicon and Intel Macs. The `notekeeper` command opens it.

To also have it in Applications, remove any copy you put there by hand, then link it:

```sh
ln -s "$(brew --prefix notekeeper)/Notekeeper.app" /Applications/Notekeeper.app
```

{: .note }
The app is not notarized by Apple. Installed with Homebrew it opens normally, but a copy downloaded from the releases page in a browser is blocked by macOS until you allow it in **System Settings → Privacy & Security**.

Update with:

```sh
brew update
brew upgrade notekeeper
```

## Build from source

### Requirements

- [Node.js](https://nodejs.org) 22.12 or newer
- A [Rust toolchain](https://rustup.rs)
- The [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your operating system (on macOS, the Xcode Command Line Tools: `xcode-select --install`)
- Git

If you use [mise](https://mise.jdx.dev), the repository's `mise.toml` pins the Node and Rust versions; run `mise install` inside the folder.

### Build

```sh
git clone https://github.com/volaka/notekeeper.git
cd notekeeper
npm install
npm run tauri build
```

The first build takes a while because Rust dependencies are compiled.

### Install the result

The bundles are written under `src-tauri/target/release/bundle/`. On macOS, copy `Notekeeper.app` from the `macos` folder into **Applications**, or open the disk image in the `dmg` folder.

### Try it without installing

```sh
npm run tauri dev
```

## First start

Click **Choose notes folder** and select an empty folder or one that already holds markdown files. Subfolders are shown as folders and every `.md` file as a note.

{: .note }
If your existing notes have labels written in their headers, Notekeeper offers to convert them. See [Use labels](labels.md#opening-a-folder-that-already-has-labels).

## Update a source build

```sh
git pull
npm install
npm run tauri build
```

Replace the old app with the new one. Your notes and settings are stored outside the app.

## Uninstall

With Homebrew, run `brew uninstall notekeeper` and delete the link in Applications if you made one. Otherwise delete the app. To remove its settings too, delete `~/.config/notekeeper`. Your notes folder is not touched; `labels.json`, `.trash` and `.history` inside it were created by Notekeeper (see [Files and folders](../reference/files.md)).
