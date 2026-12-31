# One project in several tabs: design

## Intent

The same project can be open in the editor in two tabs or windows. Today each
tab holds its own copy and saves all of it without looking, so one tab silently
overwrites the other. Within the 5-minute version window that work is gone for
good.

One tab edits, the others read and stay up to date, and the author can see and
change which is which.

## Goals

- At most one tab at a time can write to a project.
- The first tab to open a project is its **writer**; later ones are **readers**.
- Readers reload the project when it is saved.
- A reader can take over, and the writer becomes a reader.
- Every tab shows its role.
- No saved work is overwritten. Unsaved edits are lost only in a forced
  takeover, which warns, or when a save is refused because the tab is stale.

## Non-goals

- Editing in two tabs at once, or merging changes.
- Showing unsaved edits (keystrokes) in readers.
- The viewer, including its saved builds.
- Several browsers, profiles or devices.

## Constraints

- No database version change.
- The code layout rules of `CLAUDE.md`: logic in `app/lib/editor`, composables
  only wrap it.
- Web Locks needs HTTPS or localhost.

## Approaches

For tracking the writer:

- **A. Web Locks.** One named lock per project. Waiting tabs queue for it, so a
  closed or crashed writer is replaced with no timeouts and no schema change.
  Needs HTTPS or localhost.
- **B. A writer record in the database, refreshed by a heartbeat.** Works
  without HTTPS, but background tabs have slowed timers, so it needs long
  timeouts and a database migration.
- A shared worker as referee was dropped: more code, and it does not notice a
  closed tab by itself.

**Chosen: A.**

For handing over unsaved changes: **save, then hand over** was chosen over
asking the new tab whether to save or discard edits it cannot see.

## Roles

- Roles are per project. Two tabs on two projects both write.
- A tab holds or waits for a role only while the project is open in its editor.
  Closing the project, leaving the editor or closing the tab gives it up.
- When the writer goes, a waiting reader becomes the writer and says so in a
  notice. It loads the latest saved data before it allows any edit.
- Reloading the writer tab counts as closing it: a waiting reader takes the
  role, and the reloaded tab comes back as a reader.
- A reader never writes to the project, including on open.

## Taking over

1. The reader asks. Its banner says it is waiting, and the button is disabled.
2. The writer answers at once, stops taking edits, and saves unsaved changes,
   even with auto-save disabled.
3. The writer becomes a reader and shows: "Another tab took over editing. Your
   changes were saved." The asking tab loads the saved data and becomes the
   writer.

- The **asking** tab gets the role, also when other readers have waited longer.
- If the save fails, the writer stays the writer, shows the save error, and the
  asking tab says the takeover failed.
- A dialog open in the old writer with unconfirmed input is closed and the input
  dropped, as dialog contents do not count until confirmed.
- **No answer within about 5 seconds** (frozen or suspended tab): the asking tab
  offers "Take over anyway", warning that unsaved changes there will be lost.
  Cancel leaves everything as it was.
- A writer that has answered is left to finish. If it has not finished within
  60 seconds, the same offer is made (my call).
- A tab whose role was forced away becomes a reader as soon as it notices,
  reloads, and says its unsaved changes were lost.

## Protecting saved work

Every save checks, in the same transaction as the write, that the stored project
is still the one this tab last loaded or saved: the same current version,
unchanged. If not, nothing is written: the tab **discards its unsaved edits**,
reloads the stored project and says so. With roles it also becomes a reader.
This holds whatever happens to the lock, such as a frozen tab waking after a
forced takeover. Discarding was chosen over keeping the edits in version history
or asking in the tab, as the simplest.

## What a reader sees

```
[☰] Content  Media  Styles                              [Search ...]
┌ Read-only. This project is being edited in another tab. Updated 14:32. ┐
│                                                  [Take over editing] │
└──────────────────────────────────────────────────────────────────────┘
```

- The writer has a label in the menu bar: "Editing", followed by "· 1 other
  tab" (or more) when there are readers. With no readers it may be left out (my
  call).
- A reader can navigate and search. Everything that changes the project is
  disabled, including copying, as the clipboard is saved with the project, on every screen, in the menus, the search
  bar, the clipboard panel and by drag and drop. This includes Save Project,
  Project Details and Version History. Close Project works and saves nothing.
- After a reload a reader stays on the same screen, or goes to the content root
  if what it showed no longer exists.
- A reader reloads on every save, and when the project's details change. With
  auto-save disabled that means only on manual save.
- If the project is deleted, a reader returns to the library with a message.

The read-only view is done screen by screen. The lock used while restoring a
version blocks the whole page, navigation included, so it does not serve here.

## Library

A project with a writer in another tab is labelled "Being edited in another
tab". Open, Clone and Export work; Details, History and Delete are disabled. To
use them, open the project and take over. The labels follow tabs opening and
closing without a reload.

An action on a project with no writer must not race with a tab opening it: it
holds the project's lock while it runs.

## Without Web Locks

On a page without them (plain HTTP on another host, an old browser) the editor
works as today, with no roles or banners. The save check still applies, so a
stale tab discards its edits and reloads instead of overwriting.

## Testing

- Unit tests for the role and takeover rules (order of waiting tabs, save
  failure, no answer, forced takeover) and for the save check.
- A browser run with two and three tabs: open, reload of readers, takeover with
  unsaved changes and auto-save disabled, closing and reloading the writer, the
  library actions, and every editing screen in a reader.

## Docs

Add the feature to `docs/v2-features.md`.

## Left to the builder

How tabs message each other, how the readers are counted, how screens learn that
they are read-only, function signatures and message wording.
