---
title: Fix common problems
parent: How-to guides
nav_order: 14
---

# Fix common problems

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

## "Save failed"

Check that the disk has space and that you can write to the folder. Keep the note open; copy your text elsewhere if the problem persists.

## Cmd/Ctrl+F searches the wrong thing

With a note open it finds inside that note. Use **Cmd/Ctrl+K** to search all notes.

## Page titles do not appear

Turn on **Web link titles**. Only links added afterwards are looked up. Local and private network addresses are never contacted, and some sites refuse the request.

## Settings were reset

If `config.json` cannot be parsed, Notekeeper starts as if new. Choose your notes folder again; your notes are unaffected.

## Report a bug

Open an issue on [GitHub](https://github.com/volaka/notekeeper/issues). Include your operating system, the version shown in **Settings → About** and the steps to reproduce. Do not attach private notes.
