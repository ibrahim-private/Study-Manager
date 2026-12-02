# Study Manager (مكتبة الدراسة)

A file-explorer-style app for organizing study material: subjects → nested folders → files,
with tasks, due reviews, exam grades, a mistakes journal, and a daily history log.
UI is Arabic (RTL, Egyptian dialect in copy). Vanilla HTML/CSS/JS + Firebase (Auth + Firestore).
No build step: open `index.html` or serve the folder statically.

## Status & direction
- Early experimental stage, being shared with a few testers. Built mostly with AI assistance.
- Plan: rewrite in React later. So **do not over-engineer, and do not introduce ES modules,
  bundlers, or a framework now.** Keep changes small and in the existing style.
- Storage design (one Firestore doc per user) is a known, accepted limitation for now. Don't redesign it unless asked.

## How the code is organized (IMPORTANT)
All files in `js/` are **classic scripts sharing one global scope** (no import/export).
They are loaded by `<script>` tags in `index.html` **in a fixed order**; `js/main.js` must stay last.
- If you add a new file, add its `<script>` tag in `index.html` *after* anything it uses at load time
  and *before* `main.js`.
- Top-level `let`/`const` are shared across files. Never declare the same name twice (it throws a SyntaxError and breaks everything).
- Functions are called by name at runtime, so a function can live in any file as long as it is loaded before it's *called*.
- Don't convert to ES modules: the HTML is generated as strings with inline handlers
  (`onclick="moveFile('..')"`, ~190 of them) that require functions to be global.

| File | Contents |
|---|---|
| `config.js` | constants, default categories/mistake types, palettes, duration helpers |
| `firebase.js` | Firebase init (`auth`, `db`) |
| `state.js` | the single global `state` object, `uid()`, `esc()`, date helpers |
| `storage.js` | `loadDataForUser`, debounced `saveData()` |
| `auth.js` | login/signup/logout functions (the `onAuthStateChanged` listener is in `main.js`) |
| `lookups.js` | `getSubject/getFolder/getFile`, recursive folder helpers |
| `dragdrop.js` | same-container drag reordering |
| `stats.js` | progress stats, "missing" report, reviews, history logging |
| `actions.js` | nav, subject/folder/file CRUD, platforms, move |
| `selection.js` | multi-select, cut/paste, saveFile/toggleFile/deleteFile |
| `notes.js` | rich-text notes editor + drafts |
| `data-tools.js` | backup import/export, tasks, categories |
| `render.js` | `render()` entry point + shared render helpers |
| `views/*.js` | screens: auth-screen, home (also settings + due reviews), explorer, history, tests |
| `modals/*.js` | modal renderers: basic, category-duration, mistakes, grades, move |
| `main.js` | auth listener, global keydown handler, first `render()` |

## Core patterns
- **One mutable `state` object.** Views are pure-ish functions returning HTML strings;
  `render()` re-renders `#app` from state, then re-creates Lucide icons.
- **Every mutation must call `saveData()`** (debounced 500ms write of the whole user doc to Firestore)
  and then `render()`. Forgetting `saveData()` = data lost on reload.
- Folders nest recursively (`folder.folders`); files live in `folder.files`. Use the helpers in
  `lookups.js` rather than walking the tree by hand.
- Always escape user text with `esc()` when building HTML strings. Notes HTML goes through `sanitizeNoteHTML`.
- Modals are driven by `state.modal = {type, ...}` and rendered in `renderModal()` (`modals/basic.js`).
- Icons: `<i data-lucide="name">`.

## Conventions
- Arabic UI strings stay Arabic. Keep the existing tone.
- Keep functions where their section banner (`/* ---- ... ---- */`) says; new related code goes in the matching file.
- Styling is one `style.css` using CSS variables (`var(--muted)`, `var(--faint)`, ...). Reuse existing classes before adding new ones.
- Prefer small targeted edits. Read only the file you need instead of the whole project.

## Known TODOs
- `lucide@latest` in `index.html` should be pinned to an exact version.
- Firestore Security Rules should restrict each user to their own `users/{uid}` doc.

## Testing
No automated tests. After changes: check the browser console for errors, and click through
home / explorer / tests / history / settings, plus add and move a file. For a syntax check: `node --check js/<file>.js`.
