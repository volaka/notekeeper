---
title: Recover versions and deleted notes
parent: How-to guides
nav_order: 11
---

# Recover earlier versions and deleted notes

## Restore an earlier version

1. Right-click the note and choose **History…**.
2. Pick a version by date. Red lines (−) exist only in that version, green lines (+) only in the current note.
3. Click **Restore this version**.

The version you replace is saved to the history first, so you can undo the restore.

Versions are recorded when Notekeeper saves a note, at most once per interval (5 minutes by default), keeping the newest 50. Change both in **Settings**. A new note has no history yet.

## Restore a deleted note

1. Click **Trash** at the bottom of the sidebar.
2. Click **Restore** next to the item.

Restored items go to the **top level** of your notes folder, not their old location. Links that pointed to them are not repaired.

## Delete permanently

In **Trash**, click **Delete** for one item or **Empty trash** for all. This removes attachments and version history and cannot be undone.

## Empty the trash automatically

In **Settings**, set **Empty trash automatically** to 7, 30 or 90 days. The default is **Never**.

{: .warning }
Version history is not a backup: it lives inside your notes folder and is left out of zip exports. See [Export, print and back up](export-and-backup.md).
