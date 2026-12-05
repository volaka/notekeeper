---
title: Fix common problems
parent: How-to guides
nav_order: 14
---

# Fix common problems

## macOS says the app cannot be opened

This happens to a copy downloaded in a browser, because the app is not notarized. Either [install with Homebrew](install.md#install-with-homebrew), or allow it in **System Settings → Privacy & Security**.

## The app is missing from Applications after installing with Homebrew

Homebrew does not put it there by itself. Start it with the `notekeeper` command, or [link it into Applications](install.md#install-with-homebrew). If a copy is already there, move it to the Trash before linking. Spotlight may not list a linked app.

## "The folder … no longer exists"

The notes folder was moved, renamed or is on a drive that is not connected. Reconnect it and restart, or click **Choose notes folder**.

## "labels.json could not be read"

The file is damaged, often by a sync conflict or a hand edit. Notekeeper will not overwrite it. Fix the JSON or restore it from a backup. See the [format](../reference/files.md#labelsjson).

## A note opens as raw markdown

It contains HTML, footnotes or reference-style links. This protects them. See [Plain files](../explanation/plain-files.md#what-the-formatted-editor-rewrites).

## An image shows as broken

Check that the file exists. Local image paths must be relative to the note's folder and cannot start with `/` or contain `..`.

## Links broke after renaming

Renames made outside Notekeeper, and restoring from the trash, do not repair links. Edit the link, or use [unlinked mentions](links.md#turn-mentions-into-links) to relink.

## "Something went wrong"

Notekeeper hit an error while drawing the window. Pending edits are saved if possible. If some text could not be saved, the screen shows it with a **Copy text** button: copy it somewhere safe first, then click **Reload**. Please [report the error](#report-a-bug) with the message shown.

## "Save failed"

Check that the disk has space and that you can write to the folder. Keep the note open; copy your text elsewhere if the problem persists.

## Cmd/Ctrl+F searches the wrong thing

With a note open it finds inside that note. Use **Cmd/Ctrl+K** to search all notes.

## Page titles do not appear

Turn on **Web link titles**. Only links added afterwards are looked up. Local and private network addresses are never contacted, and some sites refuse the request.

## "Your settings file could not be used"

`config.json` is damaged or no longer names a notes folder. Notekeeper copies it to `config.damaged.json` in the same folder (numbered if there is already one) and starts fresh. Choose your notes folder again; your notes are unaffected. To get your old settings back, quit Notekeeper, repair the copy and rename it to `config.json`.

## "Saved by a newer Notekeeper"

Your settings or labels were written by a later version, for example on a computer that shares the folder. Notekeeper leaves the file unchanged. Update it with `brew update && brew upgrade notekeeper`.

## Report a bug

Open an issue on [GitHub](https://github.com/volaka/notekeeper/issues). Include your operating system, the version shown in **Settings → About** and the steps to reproduce. Do not attach private notes.
