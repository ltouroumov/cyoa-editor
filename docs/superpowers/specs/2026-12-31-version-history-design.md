# Version history: design

## Intent

An author can see a project's saved versions and go back to one, to undo
something from this session, return to an earlier one, or recover from a serious
mistake, without losing what they have now.

## Scope

In: listing a project's versions with their time and size, and restoring one.

Out: previewing a version, naming versions, comparing them, exporting or
deleting a single version, and handling a project open in two tabs.

## Approaches

For telling versions apart, time and size was chosen over adding a read-only
preview (much more work, as every editing screen assumes it can edit) or named
versions (pruning would have to keep them).

For where the counts come from:

- **A. Count when the history opens.** No change to saving, but slow every
  time: about 0.16 s per version of a 56 MB project, measured in Node.
- **B. Store the counts with each version.** The list is complete at once.
  Touches saving and maintenance; no database migration.
- **C. Count on first view, then remember.** Saving is untouched, but the first
  opening is slow and rewritten versions need their counts cleared.

**Chosen: B.** The history may be opened in a hurry after a mistake.

## The history window

A large modal, opened from a button on each project in the library and from
"Version History" in the editor's menu.

```
Version history: My CYOA

Today
  14:32   12 pages · 512 choices   Current
  13:05   12 pages · 340 choices                 [Restore]
Yesterday
  22:47   12 pages · 512 choices                 [Restore]
```

- Newest first, grouped by local day. A version's time is when it was last
  written (`updatedAt`, else `createdAt`).
- Counts are pages and choices still linked into the project; addons are not
  choices, and the backpack page is not a page (my call).
- The current version is marked and has no Restore button.
- A version that has not been counted yet shows its time only.
- Deleted projects, and projects with nothing saved, have no history button.

## Restoring

Restore asks for confirmation, then adds a **new** current version holding the
old one's data. No existing version is changed, so a restore is undone by
restoring the version that was current before it.

- It counts as a save: "Last Modified" and the revision move on.
- Project details (name, author, description, version, tags) are not versioned
  and stay as they are.
- **With the project open in the editor**, unsaved work is saved first. If that
  save fails, nothing is restored. The editor then reloads the restored data and
  returns to the content root, as the open screen may not exist in it. No later
  save may write the old editor state over the restored version.
- While restoring, the window cannot be closed and the editor behind it takes
  no input.
- A version that cannot be read shows an error and changes nothing.
- The modal closes on success, with a confirmation message.

## Counts

- `EditorProjectVersion` gets an optional `counts: { pages, choices }`. It is
  not indexed, so the database version does not change.
- Every write of version data writes its counts.
- Versions saved before this change are counted by the maintenance worker: after
  a save, as part of the usual run, and when the history is opened. The run on
  opening **only counts**, so nothing is pruned while the author is looking (my
  call). The list updates as counts arrive.
- Counting never changes a version's time or data, and discards its result if
  the version was written meanwhile.

## Code

- `app/lib/editor/versionData.ts`: counts a project's pages and choices.
- `app/lib/editor/library.ts`: lists versions (without their data) and restores
  one.
- `app/lib/editor/maintenance.ts` and the worker: fill in missing counts, one
  version at a time.
- `app/components/editor/library/`: the modal and the library button.
  `EditorMenuBar.vue`: the menu entry.

## Testing

Unit tests for counting, counts on every save, listing order, restore (new
version, old ones untouched, compressed and older-format data, unreadable data,
deleted project) and filling in missing counts. A browser run with the large
project in `docs/tmp/`: restore from the library and from the editor, with
unsaved changes.

## Docs

Mark "Version history" done in `docs/v2-features.md`.
