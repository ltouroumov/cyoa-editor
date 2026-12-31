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

The rules apply one after the other, from the latest version backwards. Each one
only looks at the versions older than those the rule before it covered.

| Order | Rule | Keeps | For |
|---|---|---|---|
| 1 | Recent | Every version from the hour before the latest one | Rolling back during a session |
| 2 | Hourly | The next 20 hourly versions: the last save of each hour | Returning to an earlier session |
| 3 | Daily | The next 30 daily versions: the last save of each day | Recovering from a serious mistake |

Everything else is deleted.

- There is no age limit. The rules count versions, so only hours and days with a
  save use up a place, and a rarely edited project keeps a long history.
- Time is counted from the latest version, never from today.
- When a rule stops part way through an hour or a day, the next rule still keeps
  the newest of the versions left in it (my call).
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

After a save that creates a new version, for that project only, in a Web Worker
so the editor is not blocked. It prunes, then compresses what is left, including
versions saved before this change.

- The worker opens its own database connection. The save only sends it the
  project ID and does not wait.
- A failure in the worker does not fail the save. It is retried after the next
  new version.
- One project is processed at a time.
- A version is only replaced by its compressed form if it has not been written
  since it was read, so another open tab cannot lose work.
- Compression happens outside database transactions.

## Code

- `app/lib/editor/retention.ts`: decides which versions to delete, from their
  times alone.
- `app/lib/editor/versionData.ts`: compresses and reads version data.
- `app/lib/editor/maintenance.ts`: prunes and compresses one project's
  versions; takes the database.
- A worker file that only wraps `maintenance.ts`, started from
  `useEditorLibrary`.

## Testing

Unit tests for each rule, the handover between rules, a long gap in editing,
pruning repeatedly as versions are added, compressed and uncompressed reads, and
open, clone and export afterwards. A browser run with the large project in
`docs/tmp/`, checking that the worker runs in a production build.

## Docs

Update "Prune old data" (partial: deleted projects are still kept) and
"Version history" in `docs/v2-features.md`.
