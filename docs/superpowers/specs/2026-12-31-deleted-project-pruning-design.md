# Pruning deleted projects: design

## Intent

A deleted project stays recoverable for a while, takes less space the longer it
has been deleted, and is eventually removed.

## Scope

In: pruning the versions of deleted projects, permanently removing old ones,
and doing both in the background.

Out: a "delete permanently" button, a countdown in the library, settings for the
numbers below, and sweeping while only the viewer is open.

## Rules

Age is the time since `deletedAt`, in periods of 24 hours.

| Deleted for | Kept |
|---|---|
| Under 10 days | Every version |
| 10 days to under 21 | The 10 latest versions |
| 21 days to under 30 | The latest version |
| 30 days or more | Nothing: the project and all its versions are removed |

- "Latest" goes by a version's time (`updatedAt`, else `createdAt`). The
  project's current version counts as one of those kept and is always among them.
- A deleted project without `deletedAt` gets it set to now when a sweep first
  sees it, and ages from then.
- Removal cannot be undone. Restoring before that brings back what is left, and
  deleting again starts the count over.
- Projects already deleted for longer than these limits are treated the same on
  the first sweep (no grace period).
- Projects that are not deleted are never touched.

## Sweep

- While the editor page is open, on the library or in a project: once when it
  opens, then every 5 minutes.
- Deleted projects are handled one after another, never two at once.
- A failure on one project is logged and does not stop the others. The next
  sweep tries again.

## Approaches

- **A. A timer on the editor page that asks the maintenance worker to sweep.**
  The worker already takes one job at a time, so a sweep cannot overlap the
  pruning that follows a save.
- **B. A separate worker for sweeping.** Independent, but two workers could
  then work at once.
- **C. Check when the library is opened.** Simpler, but does not run every 5
  minutes.

**Chosen: A** (my call: the other two miss a stated requirement).

## Safety

- Whether a project is still deleted, and its age, are read again in the same
  transaction that removes anything. A project restored in the meantime, in this
  tab or another, is left alone.
- Removing a project and its versions happens in one transaction: both or
  neither.
- Version data is not read inside that transaction, so saves are not held up.

## Code

- `app/lib/editor/retention.ts`: what a given age keeps.
- `app/lib/editor/maintenance.ts`: sweeps the deleted projects; takes the
  database.
- The maintenance worker takes a second kind of message, for a sweep.
- `app/pages/editor.vue` starts and stops the timer.

Remaining versions are not compressed by the sweep.

## Testing

Unit tests for each boundary (10, 21 and 30 days), a missing `deletedAt`, a
restore during a sweep, a failing project, and projects that are not deleted. A
browser run in a production build, with deletion dates moved back.

## Docs

Update "Prune old data" in `docs/v2-features.md` (then `[Done]`) and Data
Persistence in `docs/architecture.md`.
