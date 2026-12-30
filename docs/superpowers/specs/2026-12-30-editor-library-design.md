# Editor library and saving: design

## Why

The editor cannot yet be trusted with a project. Projects should be managed
reliably from the library, and work done in the editor should not be lost.

## Goals

- Create, import (V1 and V2), clone, search, open, export (V2) and delete
  projects all work.
- Auto-save keeps working, and closing a project does not lose edits.
- The logic behind these has tests.

## Non-goals

- Export to V1.
- Version history, pruning and project recovery. They are stage two and only
  get tracker entries now.
- Editing tags, renaming projects, thumbnails.
- Zip export, checking cross-references on import.
- Editing features inside a project, except where an edit is not saved.
- A new storage layout or compressed versions.

## Approaches

- **A. Fix each bug where it is.** Smallest change, but the logic stays in
  composables and components, which the tests do not reach.
- **B. Move library and save logic into `app/lib/editor` and test it.** More
  change, follows the code layout rules, and gives history a base to build on.
- **C. B, plus compressed versions and pruning.** Fixes storage growth now, but
  needs a database migration and is most of stage two.

**Chosen: B.** It fixes the bugs with tests that keep them fixed, without
taking on stage two.

## Design

### Structure

- `app/lib/editor/library.ts`: create, import, load, save, clone, delete and
  export, as functions that take the database.
- `app/lib/editor/autoSave.ts`: decides when to save. It takes the save
  function as an argument and knows nothing of Vue.
- `useEditorLibrary`, `useEditorAutoSave` and the components only wrap these
  and show messages.
- `fake-indexeddb` is added as a dev dependency for the tests.
- No database version change. The only new field, `deletedAt`, is not indexed.

### Library

| Action | Behaviour |
|---|---|
| Create | Needs a non-blank name. Cancelling or closing the dialog does nothing |
| Import | V1 and V2. A file that cannot be read shows an error and leaves nothing behind. The same file can be picked again |
| Clone | Copies the latest saved state and the tags, not the history. Named "… (copy)" |
| Search | By name, ignoring case. The list updates as you type |
| Open | A missing or unreadable project shows an error and stays in the library. A deleted project cannot be opened from its URL |
| Export | V2 file, upgraded from older shapes first, named after the project |
| Delete | Asks for confirmation, then soft-deletes and records `deletedAt` |

The list shows the real last modified date and the project's real tags, so
none for now. The hardcoded date and tag go.

Search is listed as done in the tracker, but from the code the list only
refreshes when the database changes, not when the search text does.

### Saving

- **Every edit marks the project as changed**, including reordering and child
  width changes.
- **One save at a time.** A save asked for while one runs happens after it.
- **Edits made during a save stay unsaved** until the next one. Today they are
  marked as saved.
- **A failed save** releases the lock, shows an error, keeps the project marked
  as unsaved, and is tried again on the next change or interval.
- **Opening or closing a project** resets the save state and cancels timers.
- **Pending form edits** (the 300 ms delay) are applied before any save.
  Modals with their own confirm button are not saved until confirmed.
- The version rule is unchanged: a save updates the current version if it is
  under 5 minutes old, and manual save always makes a new one.

### Closing

- **Close Project** saves unsaved changes first, even with auto-save disabled.
  If that fails, the project stays open and the error is shown.
- **Closing or reloading the tab** with unsaved changes shows the browser's
  warning.
- **Leaving the editor page** inside the app does the same as Close Project.

### Tracker

Update the statuses in `docs/v2-features.md`, and add as planned:

- Recover deleted projects.
- Prune old data, including hard deletion 30 days after a project is deleted.
  Projects deleted before this change have no `deletedAt`; their 30 days start
  when pruning first sees them.
- Browse and restore version history (already listed as partial).

## Testing

- Unit tests for every library action and for the save rules above, including a
  failing save and an edit made during a save.
- A browser run of each action and of close and reload, using the sample files
  and the large V1 project in `docs/tmp/`.

## Left to the builder

Function signatures, message wording, the export file name's clean-up rules,
and how pending form edits are registered and applied.
