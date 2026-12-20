# TaskFlow

A small, responsive to-do app built with plain **HTML, CSS and JavaScript** for the
Coursera peer-reviewed project in *Using Microsoft Copilot for Writing HTML, CSS,
and JavaScript* (Introduction to Web Development).

No frameworks, no build step, no dependencies.

## What it does

- Add tasks with a priority (low / medium / high)
- Filter between **All**, **Active** and **Completed**
- Toggle tasks done, delete a single task, or clear every completed task
- Live summary of open, done and total tasks
- Saves to `localStorage`, so the list survives a refresh
- Validates input and shows an accessible inline error
- Responsive layout: a two-column hero on desktop, a single column on mobile
- Keyboard friendly: skip link, visible focus states and labelled controls

## Run it

```bash
git clone https://github.com/Ahmedbakr78/intro-web-copilot-project.git
cd intro-web-copilot-project
```

Then open `index.html` in a browser (double-click it, or serve it with
`python3 -m http.server 8000` and visit `http://localhost:8000`).

## Tests

The logic in `app.js` is split into pure functions and exported for Node, so the
test suite needs no browser and no packages:

```bash
node tests.js
```

It covers title validation, task creation, filtering, toggling, deleting, the
summary counts and localStorage round-trips (using a storage stub).

## Project structure

```
.
├── index.html    # semantic markup, form, filter toolbar, task template
├── styles.css    # design tokens, flex/grid layout, media queries
├── app.js        # pure logic + DOM wiring + localStorage persistence
├── tests.js      # dependency-free Node test runner
└── README.md
```

## How Copilot Assisted

Microsoft Copilot was used as a pair programmer at every stage. I described what
I wanted, reviewed what it produced, and refined the result. Here is the trail:

### 1. Requirements → plan

> **Prompt:** "I'm building a peer-reviewed project for a Coursera web
> development course. Suggest a scope for a small static app that shows semantic
> HTML, responsive CSS, and interactive JavaScript with localStorage and
> unit-testable functions."

Copilot proposed a to-do app with priorities and filters. I kept that scope
because it touches every rubric item without turning into a large project.

### 2. HTML structure

> **Prompt:** "Write semantic HTML5 for a to-do app: header with nav, hero, a
> task form with labels, a filter toolbar, an empty state, a template for task
> items, and a footer. Use ARIA only where it helps."

Copilot produced the first draft of `index.html` (header / main / section / form /
ul / template / footer). I refined it: added the skip link, `aria-describedby` for
the error message, `role="alert"` on the error, `aria-pressed` on the filter
buttons, and a `<template>` so task rows are cloned instead of assembled from
HTML strings.

### 3. CSS styling

> **Prompt:** "Style this with a warm, modern palette using CSS custom
> properties. Use flexbox and grid, make it responsive with a media query, and
> include focus-visible styles and reduced-motion support."

Copilot generated the initial tokens and layout. I tuned the breakpoints
(two-column hero collapses at 860px, the form stacks at 640px), added priority
badge colours via `data-priority`, and made task rows reflow on small screens
with `grid-template-areas`.

### 4. JavaScript interactivity

> **Prompt:** "Write vanilla JS for the to-do app. Keep validation, task
> creation, filtering and summary as pure functions I can unit test in Node, then
> wire up the DOM separately. Persist to localStorage."

Copilot's first version put everything inside event handlers. I asked it to split
the logic into pure functions (`validateTaskTitle`, `createTask`, `filterTasks`,
`toggleTask`, `removeTask`, `summarize`), export them behind a `module` guard, and
guard DOM setup with `typeof document !== "undefined"` so `tests.js` can `require`
`app.js` in Node.

### 5. Debugging and refinement

Issues found while testing, fixed with Copilot's help:

- **Tasks vanished after refresh** → persistence ran inside `render()` before the
  state update; moved it into a `persist()` helper called after each change.
- **Corrupt localStorage crashed the app** → added an `isTask()` shape check and
  a `try/catch` around JSON parsing.
- **Filter styles went stale** → replaced manual class removal with
  `classList.toggle` and updated `aria-pressed` at the same time.
- **"Clear completed" was clickable with nothing completed** → the button is now
  disabled when the completed count is zero.
- **Checkbox and delete had no accessible name** → added dynamic `aria-label`s
  that include the task title.

### What came from Copilot vs. what I changed

| Area      | Copilot's contribution            | My refinement                                          |
| --------- | --------------------------------- | ------------------------------------------------------ |
| Scope     | To-do app with priorities         | Trimmed to features that map to the rubric             |
| HTML      | Semantic skeleton                 | Skip link, ARIA states, `<template>` rendering          |
| CSS       | Tokens, grid and flex layout       | Breakpoints, priority colours, reduced motion          |
| JS        | Handlers and validation           | Pure-function split, Node exports, storage guards       |
| Debugging | Cause/fix suggestions             | Reproduced each bug and covered the logic with tests    |

Copilot output was treated as a draft, not a final answer: every change was
reviewed, run in the browser, and where possible covered by a test.

## Accessibility notes

- Landmarks (`header`, `nav`, `main`, `footer`) and a skip link
- Every form control has a label; errors use `role="alert"` and `aria-invalid`
- Filter buttons expose their state with `aria-pressed`
- Visible `:focus-visible` outlines and `prefers-reduced-motion` support
