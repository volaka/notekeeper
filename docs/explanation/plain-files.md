---
title: Plain files
parent: Explanation
nav_order: 1
---

# Plain files, and how they stay safe

## Why files

A note is a markdown file, a folder is a folder, and a note's title is its file name. You can read your notes without Notekeeper, search them with other tools, put them under version control and move to another app by pointing it at the same folder.

The cost is that nothing sits between your notes and the rest of your computer. Other programs can change them at any moment, so Notekeeper is built to expect that.

## Saving

Saving is automatic. Each save writes a temporary file and then renames it over the note, so a crash mid-save leaves the previous content rather than a half-written file.

Before overwriting, Notekeeper checks whether the file changed since it last read it. If it did, it asks instead of choosing for you. See [Sync](../how-to/sync.md#handle-changes-made-elsewhere).

## What the formatted editor rewrites

The formatted editor reads markdown into a document and writes markdown back when you edit. Opening, reading or clicking around in a note does not change the file; only your edits do. After an edit, the output may differ in style from what you had, such as list markers or spacing.

Some constructs cannot survive that round trip: HTML, footnotes and reference-style links. Notes that contain them open in raw view, where the text is saved exactly as you edit it. If you rely on a particular markdown style, use raw view.

## Keeping notes connected

Links between notes are ordinary relative links, so they work in other markdown tools too. The price of relative paths is that moving a file would break them. Notekeeper repairs links when *it* renames or moves something; it cannot do so for changes made elsewhere.

Attachments follow the same idea: a `.assets` folder beside the note, rather than a hidden store.

## History, trash and backups

These protect against different mistakes. History helps when you changed something you wanted to keep. The trash helps when you deleted something. Neither helps if the disk fails or the folder is removed, because both live inside it. For that, keep a [backup](../how-to/export-and-backup.md) or a synced copy.
