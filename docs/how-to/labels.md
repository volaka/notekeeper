---
title: Use labels
parent: How-to guides
nav_order: 5
---

# Use labels

Labels group notes across folders.

## Add or remove a label

Type in the **Add label** field above the note and press **Enter**. Existing labels are suggested. Click **×** on a label to remove it.

## Nest labels

Use `/`: `work/api` is a sub-label of `work`.

## Filter by label

Click a label in the sidebar. Notes with that label or any sub-label are listed. Typing in the search box then searches only those. Click the label again, or **✕** in the filter bar, to clear.

## Rename or recolor a label

Right-click a label, in the sidebar or on a note.

- **Rename:** edit the name and press **Enter**. Adding `/` moves it under another label. Sub-labels and color follow. You cannot rename to a label that already exists.
- **Color:** pick one of eight colors, or **Default color**. A sub-label without its own color uses its parent's.

## Opening a folder that already has labels

Notes written elsewhere usually name labels in their header:

```yaml
---
labels: [work, ideas]
---
```

When you open such a folder, Notekeeper asks whether to **Convert** them to label IDs stored in `labels.json`. Conversion rewrites those notes and changes their modified dates, so back up the folder first. If you choose **Not now**, each note is converted the next time it is saved with changes. Renaming a label requires the conversion.

[Why labels use IDs](../explanation/labels.md)
