---
title: Daily notes and templates
parent: How-to guides
nav_order: 8
---

# Daily notes and templates

## Open a daily note

| Day | Do this |
|:--|:--|
| Today | **Cmd/Ctrl+D**, or **Today** in the sidebar |
| Another day | **▾** next to **Today** |

Daily notes are saved as `Daily/YYYY-MM-DD.md`. A new one starts with the written-out date as its heading. An existing one is just opened.

## Create a template

Add a note to the `Templates` folder at the top level of your notes folder (create the folder if needed). Any note there is a template. It can include a header with labels.

Use these placeholders:

{% raw %}
| Placeholder | Becomes |
|:--|:--|
| `{{title}}` | The new note's name |
| `{{date}}` | Date as `YYYY-MM-DD` (for a daily note, that note's day) |
| `{{time}}` | Current time as `HH:mm` |
| `{{datetime}}` | Date and time |
{% endraw %}

Other text in double braces stays as written.

## Create a note from a template

1. Press **Cmd/Ctrl+Shift+N** to create next to the open note, click **Template** to create at the top level, or right-click a folder and choose **New from template here…**.
2. Pick a template, type a name and press **Enter**.

An existing note is never overwritten.

## Use a template for daily notes

In **Settings**, enter the template's name under **Daily note template**. Leave it empty for the default heading.

## Use different folders

Change **Daily notes folder** and **Templates folder** in **Settings**. Nested paths such as `Journal/2030` work. Folder names starting with a dot are not accepted; the default is used instead. Existing files are not moved.

{: .tip }
Checkboxes inside templates also appear in the [Tasks view](tasks.md).
