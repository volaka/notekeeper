---
title: Sync or edit in other apps
parent: How-to guides
nav_order: 13
---

# Sync, or edit notes in other apps

Notekeeper has no sync service. Because notes are files, you can use the tool you prefer: a cloud-synced folder, Git, or a file synchronizer.

## Set up sync

1. Put your notes folder inside the synced location.
2. Choose it with **Settings → Notes folder → Change…**.
3. Sync the whole folder, including `labels.json` and the `.assets` folders. `.trash` and `.history` are optional.

## Handle changes made elsewhere

Notekeeper watches the folder. If the open note changes on disk and you have no unsaved edits, it reloads.

If you do have unsaved edits, nothing is overwritten and a bar appears:

| Message | Choices |
|:--|:--|
| This note changed on disk. | **Reload** takes the disk version. **Keep mine** saves yours over it. |
| This note was deleted or moved outside Notekeeper. | **Keep it (save again)** recreates it. **Close note** lets it go. |

## Rename outside the app

Renaming or moving files in other apps does not update links, and a note's `.assets` folder must be renamed with it. Do renames inside Notekeeper when you can.

## Settings do not sync

App settings live in `~/.config/notekeeper/config.json`, separately on each computer. Labels and their colors travel with the notes folder.
