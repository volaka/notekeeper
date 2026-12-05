---
title: Settings
parent: Reference
nav_order: 4
---

# Settings

| Setting | Choices | Default | Key in `config.json` |
|:--|:--|:--|:--|
| Theme | Dark, Light | Dark | `theme`: `dark`, `light` |
| Color palette | Indigo & olive, Teal & sand, Rose & slate, Paper & forest | Indigo & olive | `palette`: `indigo`, `teal`, `rose`, `forest` |
| Text size | 14, 16, 18, 20 px | 16 | `fontSize` (12–24) |
| Editor width | Narrow (620 px), Normal (760 px), Wide (980 px) | Normal | `width`: `narrow`, `normal`, `wide` |
| Autosave | 0.3, 0.8, 2, 5 s | 0.8 s | `autosaveMs` (200–10000) |
| Spellcheck | On, Off | On | `spellcheck` |
| Web link titles | On, Off | Off | `linkTitles` |
| Default sort | Name, Last modified | Name | `sort`: `name`, `modified` |
| Notes folder | Any folder | Chosen at first start | `notesPath` |
| Empty trash automatically | Never, 7, 30, 90 days | Never | `trashDays` (`null` or 1–3650) |
| Daily notes folder | Folder path | `Daily` | `dailyFolder` |
| Templates folder | Folder path | `Templates` | `templatesFolder` |
| Daily note template | Template name | empty | `dailyTemplate` |
| Version history | At most every 1, 5, 15, 60 min | 5 min | `historyMinutes` (0–1440) |
| Versions kept per note | 10, 50, 100, 500 | 50 | `historyKeep` (1–1000) |

**Backup → Export as zip…** creates a [backup](../how-to/export-and-backup.md). **About** shows the version and the settings file path.

## The settings file

Settings are stored in `~/.config/notekeeper/config.json`, which also remembers open tabs and the last note. The ranges in parentheses apply if you edit it by hand; quit Notekeeper first, because it rewrites the file. It also holds a `formatVersion`; leave that as it is (see [compatibility](files.md#format-versions-and-compatibility)).

```json
{
  "notesPath": "/Users/you/Notes",
  "theme": "dark",
  "palette": "indigo",
  "fontSize": 16,
  "trashDays": 30
}
```

The outline panel, full-width toggle and recent commands are remembered by the app itself, not in this file.
