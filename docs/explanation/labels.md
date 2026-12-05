---
title: Why labels use IDs
parent: Explanation
nav_order: 2
---

# Why labels use IDs

Note headers store an ID such as `lbl_1a2b3c4d`, and `labels.json` says what it means.

If notes stored names, renaming a label would rewrite every note that uses it: their modified dates would change and sync tools would have many files to reconcile. With IDs, a rename or color change touches one file, and sub-labels follow automatically because they point at their parent's ID.

The trade-off is that a header is less readable on its own, and `labels.json` matters. Keep it with your notes when you copy or sync them. If an ID is missing from it, the label is hidden in the app but left in the note.

Names are still accepted. A label typed by hand in a header is shown as written, and becomes an ID when Notekeeper converts or next saves the note. That is why folders from other tools work without preparation.

To change labels, see [Use labels](../how-to/labels.md).
