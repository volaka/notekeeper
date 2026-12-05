---
title: A daily planning routine
parent: Tutorials
nav_order: 2
---

# A daily planning routine

In this lesson you set up a template for daily notes, plan a day, and review every open task from one place. It assumes you finished [Your first notes](first-notes.md).

## 1. Make a template

1. Click **＋ Folder** and name the folder `Templates`.
2. Right-click it, choose **New note here** and name the note `Day`.
3. Type this into it:

{% raw %}
```text
# Plan for {{date}}

## Top three

## Notes
```
{% endraw %}

Type each heading with `# ` or `## ` so it becomes a real heading.

## 2. Use it for daily notes

Open **Settings** (bottom of the sidebar), find **Daily note template** and type `Day`. Click **Close**.

## 3. Open today

Press **Cmd/Ctrl+D**. Notekeeper creates a `Daily` folder and a note named after today's date, filled from your template, with the date placeholder replaced.

Press **Cmd/Ctrl+D** again at any time to come back to it. It is never overwritten.

## 4. Plan with tasks and due dates

Under *Top three*, type `[ ] ` and then your first task. Include a date written as year-month-day, for example:

```text
Call the nursery 2030-04-02
```

Once the cursor leaves the date, it is shown in a readable form. Click it to open a date picker and choose another day.

Add two more tasks, one with a date and one without.

## 5. Review everything

Press **Cmd/Ctrl+Shift+T**. The **Tasks** view lists open tasks from all your notes, including the ones from *Garden plan*.

![The Tasks view grouped by due date](../assets/images/tasks.png)

- Set **Group by** to **Due date**. Tasks fall under *Overdue*, *Today*, *Upcoming* and *No date*.
- Tick a task. The checkbox is updated in the note it came from.
- Click a task's text to jump to it.

## 6. Look at another day

Click **▾** next to **Today** in the sidebar and pick tomorrow. You get tomorrow's note, ready to fill in.

## What you learned

You created a template, connected it to daily notes, gave tasks due dates, and reviewed them across your notebook.

For the options behind these features see [Daily notes and templates](../how-to/daily-notes-and-templates.md) and [Track tasks](../how-to/tasks.md).
