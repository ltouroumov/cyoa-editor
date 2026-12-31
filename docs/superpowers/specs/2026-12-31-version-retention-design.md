# Version pruning and compression: design

## Intent

Stored history takes less space and stops growing with every save, while an
author can still roll back within an editing session, to an earlier session, or
a long way back when something went badly wrong. Browsing and restoring
versions is the next task and builds on this.

## Scope

In: pruning old versions of a project and compressing the ones kept.

Out: the history screen and restoring, storing images apart from versions,
permanent removal of deleted projects, settings for the numbers below.

## Approaches

- **A. Compress each older version whole.** Every version stays
  self-contained. Uploaded images are still copied into each one and barely
  shrink.
- **B. A, plus store each image once, shared between versions.** Far smaller
  for image-heavy projects, but needs a migration, changes to every read and
  write, and cleanup of unused images, where a mistake loses images.
- **C. Store differences between versions.** Smallest for text, but pruning has
  to rebuild the chain and one damaged link loses what follows.

**Chosen: A.** It meets the goal, and B can be added later.

## What is kept

A version is kept when any of these rules keeps it:

| Rule | Keeps | For |
|---|---|---|
| Recent | Every version from the hour before the latest one | Rolling back during a session |
| Hourly | The last version of each hour, for 20 hours | Returning to an earlier session |
| Daily | The last version of each day, for 30 days | Recovering from a serious mistake |

Everything else is deleted.

- Time is counted from the latest version, never from today. Leaving a project
  alone removes nothing.
- "20 hours" and "30 days" mean hours and days that have a save, not clock time
  (my call, following from the point above).
- The rules overlap: one version can satisfy several.
- Hours and days are those of the local time zone.
- A version's time is when it was last written (`updatedAt`, else `createdAt`).
- Manual saves are treated like any other version.
- The project's current version is always kept.

## Compression

- Every version except the current one is stored as gzipped JSON, using the
  browser's `CompressionStream`. The current one stays as it is, because
  auto-save rewrites it.
- A compressed version holds a `Blob` in `data`, so listing versions does not
  read the contents. No database version change.
- All reads of version data go through one function that handles both forms.
  Older project shapes are still upgraded after reading.

## When it runs

After a save that creates a new version, for that project only. It prunes, then
compresses what is left, including versions saved before this change.

- The save does not wait for it, and a failure in it does not fail the save.
  It is retried after the next new version.
- A version is only replaced by its compressed form if it has not been written
  since it was read, so another open tab cannot lose work.
- Compression happens outside database transactions.

## Code

- `app/lib/editor/retention.ts`: decides which versions to delete, from their
  times alone.
- `app/lib/editor/versionData.ts`: compresses and reads version data.
- `app/lib/editor/library.ts`: applies both.

## Testing

Unit tests for each rule, the boundaries, a long gap in editing, compressed and
uncompressed reads, and open, clone and export afterwards. A browser run with
the large project in `docs/tmp/`.

## Docs

Update "Prune old data" (partial: deleted projects are still kept) and
"Version history" in `docs/v2-features.md`.
