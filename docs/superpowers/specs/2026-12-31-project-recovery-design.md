# Recovering deleted projects

## Intent

A safety net for authors who delete a project by mistake, which a confirmation
dialog does not fully prevent.

## Scope

In: showing deleted projects in the library, exporting them and restoring them.

Out: pruning projects or old versions (a separate task), permanent deletion,
sorting, and browsing version history.

## Approaches

There is one sensible way. Deletion already only marks a project (`deleted`,
`deletedAt`) and keeps its versions and details, so recovery lists marked
projects on request and removes the mark. No database change. A separate
"trash" screen was not considered further: the list and its search already
exist.

## Design

```
[ Search ...                              ] [filter ▾]
                                              ✓ Show deleted projects

My CYOA                                        ✎  ⤓  ⧉ | 🗑
Old Draft   [Deleted 2026-12-30]                 [⤓] [↺ Restore]
```

**Menu.** A button to the right of the search bar, with one entry, "Show
deleted projects". The button is highlighted while the entry is on. The setting
is off again the next time the library is opened.

**Deleted entries.** They sit among the others, dimmed, with a "Deleted" label
and the deletion date (the label alone when no date was recorded). Their only
controls are Export and Restore, and the title cannot be clicked. Search covers
them while they are shown.

**Export.** Downloads the last saved version with the project details, exactly
as for any project, and leaves it deleted. As for other projects, there is no
Export button when nothing was ever saved.

**Restore.** Removes `deleted` and `deletedAt`. History and details are kept and
"Last Modified" does not change. A failure shows an error.

Opening, cloning, saving and editing the details of a deleted project stay
refused.

**Code.** `app/lib/editor/library.ts` (listing, export, restore), with tests,
and `app/components/editor/library/LibraryTable.vue`.

**Docs.** Update "Delete a project" and "Recover deleted projects" in
`docs/v2-features.md`.
