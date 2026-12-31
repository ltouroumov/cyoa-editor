# Versioned project details, numbered exports and import into a project

## Intent

All of a project's details are part of its version history. An author who
works on several computers can tell which downloaded file is newer, and can
load that file into the project they already have.

This replaces the decision in the
[project details design](2026-12-30-project-details-design.md) that details are
not versioned, and the matching line in the
[version history design](2026-12-31-version-history-design.md).

## Goals

- Title, author, version, description and tags are saved with each revision.
- Each project has a UUID, besides its database ID.
- A revision number is the previous value + 1 and travels in the file, so it
  carries across computers.
- An exported file says its revision and when its content was saved.
- A file can be imported into an existing project without losing anything.

## Non-goals

Syncing, merging or comparing two copies, previewing a file before import, and
anything in the viewer. The author's own `version` text is unrelated to the
revision number and keeps working as it does.

## Anti-goals

- An import that overwrites work with no way back.
- A file of another project landing in this one without a warning.
- An old file looking newer because it was downloaded or imported again.

## Approaches

- **A. Details and revision on each history entry, beside the data (chosen).**
  The project format does not change, and the history reads both without
  decompressing. Every way of writing an entry has to carry them.
- **B. Details inside the project data.** Versioned automatically, but changes
  the format, needs older data upgraded, and makes the details dialog read and
  rewrite the whole project.

A was chosen because details are edited in a dialog with Save and Cancel, not
like project content.

## Design

### Data

- A project has a `uuid` that no revision changes (only a confirmed import of
  a mismatched file does, see below). No two library entries share
  one.
- A history entry holds `details`, `revision` and the time its content was
  saved (`savedAt`), beside `data`. The existing `version` field is a write
  counter for detecting stale saves and is not the revision.
- The library entry keeps a copy of the current revision's details and number,
  for listing.
- `savedAt` differs from the entry's write time only for imports, which keep
  the file's time. History order and pruning keep using the write time.

### Upgrading stored projects

Every project, deleted ones included, gets a UUID. Its current entry gets the
library's details and revision number. Older entries have neither: the history
shows no number for them, and restoring one keeps the current details.

### Revisions

- A new history entry is the previous revision + 1. This covers manual save,
  restore, saving the details and the first save after the auto-save window.
- Auto-save may update the current entry in place, keeping its number, unless
  that entry has been exported. Exporting marks it, and the next change starts
  a new revision, also when another tab is editing. Reading the data and
  marking it must not let a save slip in between.
- Restoring brings back the old entry's details with its data.
- Saving the details dialog with a change makes a new revision. Without a
  change it does nothing. With the project open, unsaved work is saved first
  and the editor carries on from the new revision.
- The version history shows each entry's number.

### Export

- `$project` in the file gains `id` (the UUID), `revision` and `savedAt`. All
  are optional on import, so older files still load.
- The file is named `My-CYOA_r13_2026-12-31_1432.json`: the title as it is
  cleaned today, the revision, and `savedAt` in local time.

### Import into a project

Offered on each library entry and in the editor's menu (my call). Unavailable
for deleted projects and for projects held by another tab, like version
history.

The file becomes a new revision holding its data and details:

- Its number is the file's if higher than the current one, else current + 1.
- If the file's time is older than the current one, or its number is not
  higher, or it has neither, the author confirms first. The prompt shows both
  numbers and times.
- A file with a different UUID warns, naming both titles. On confirming, the
  project takes the file's UUID, so two copies upgraded separately can be
  joined. Refused if another library project, deleted ones included, has that
  UUID. The UUID changes in no other way.
- A file with no UUID (older export or V1) is allowed after a warning, and the
  project keeps its UUID.

With the project open, this behaves like restore: unsaved work is saved first,
nothing is imported if that fails, and the editor reloads at the content root.
A file that cannot be read changes nothing. A V1 file lists what the conversion
changed, as library import does.

### Library import

- A file whose UUID is new keeps its UUID, revision and time.
- A file with no UUID gets one and starts at revision 1.
- A file whose UUID is already in the library asks: **update** that project
  (as above) or **add a separate copy**, which gets a new UUID.
- If that project is deleted, updating restores it first (my call).
- If another tab holds it, only the separate copy is offered (my call).

### Clone

A clone is a new project: new UUID, revision 1, same details with "(copy)" on
the title.

## Testing

Unit tests for the upgrade, carrying details and revision through every way of
writing an entry, numbering, sealing on export, file name and header, and each
import rule. A browser run: export, edit, import into a second browser profile.

## Docs

`$project` in `docs/formats/v2.md`, and the Library, Import and export, Saving
and Project settings tables in `docs/v2-features.md`.

## Left to the builder

Component layout, wording of prompts, indexes and how the database upgrade is
written.
