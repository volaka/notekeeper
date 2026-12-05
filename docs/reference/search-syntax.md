---
title: Search syntax
parent: Reference
nav_order: 5
---

# Search syntax

Applies to the sidebar search. Matching ignores case and covers note names, label names and text. All conditions must be true.

| Query | Matches notes that… |
|:--|:--|
| `budget` | contain "budget", also inside longer words |
| `budget travel` | contain both words |
| `"next steps"` | contain that exact phrase |
| `-draft` | do not contain "draft" |
| `-"old plan"` | do not contain that phrase |
| `label:work` | have the label `work` or a sub-label |
| `label:"reading list"` | have a label with spaces in its name |
| `folder:projects` | are in a folder whose path starts with `projects` |
| `folder:projects/web` | are in that subfolder path |

Example:

```text
meeting "action items" -cancelled label:work folder:2030
```

`-` excludes words and phrases only; it does not negate `label:` or `folder:`. The trash is never searched.
