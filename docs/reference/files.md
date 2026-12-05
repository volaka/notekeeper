---
title: Files and folders
parent: Reference
nav_order: 7
---

# Files and folders

## Layout of a notes folder

```text
Notes/
├── Garden plan.md
├── Garden plan.assets/      attachments of "Garden plan"
│   └── photo.png
├── Shopping/
│   └── Seed list.md
├── Daily/
│   └── 2030-04-02.md
├── Templates/
│   └── Day.md
├── labels.json              label names, colors, nesting
├── .trash/                  deleted items
└── .history/                earlier versions of notes
```

The sidebar shows folders and `.md` files. Names starting with a dot, and `.assets` folders, are hidden.

## Note header

A note may begin with YAML frontmatter:

```markdown
---
labels:
  - lbl_1a2b3c4d
pinned: true
---

# The note starts here
```

| Key | Meaning |
|:--|:--|
| `labels` | List of label IDs. Names such as `work/api` are also read. |
| `pinned` | `true` pins the note. |

Other keys are kept. When a note is saved the header is rewritten, so YAML comments and custom formatting in it are not preserved. A header with invalid YAML is treated as ordinary text.

## labels.json

```json
{
  "lbl_1a2b3c4d": { "name": "work", "color": "blue" },
  "lbl_5e6f7a8b": { "name": "api", "parent": "lbl_1a2b3c4d" }
}
```

An ID is `lbl_` followed by eight hexadecimal digits. Colors: `red`, `orange`, `yellow`, `green`, `teal`, `blue`, `purple`, `pink`.

## Version history

`.history/<path of the note>/<YYYY-MM-DDTHH-mm-ss>.md`, in local time. Each file is a complete earlier copy.

## Trash

`.trash/` holds deleted notes and folders. `.trash/.deleted.json` records when each was deleted.

## Outside the notes folder

`~/.config/notekeeper/config.json` holds [settings](settings.md#the-settings-file).
