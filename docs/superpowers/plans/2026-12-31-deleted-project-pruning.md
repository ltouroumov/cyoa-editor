# Pruning Deleted Projects Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prune and eventually remove deleted editor projects, in the background.

**Architecture:** `retention.ts` says what an age keeps, `maintenance.ts` sweeps the deleted projects given a database, and the existing maintenance worker runs the sweep when the editor page asks, on a 5-minute timer.

**Tech Stack:** Nuxt 4, Dexie 4, the existing Web Worker, Vitest with `fake-indexeddb`.

**Spec:** `docs/superpowers/specs/2026-12-31-deleted-project-pruning-design.md`

## Global Constraints

- Age is the time since `deletedAt`: under 10 days every version; 10 to under 21 the 10 latest; 21 to under 30 the latest one; 30 or more, the project and all its versions are removed.
- "Latest" goes by `updatedAt`, else `createdAt`; the current version is one of those kept.
- A deleted project without `deletedAt` gets it set to now, and ages from then.
- Projects that are not deleted are never touched.
- Sweep when the editor page opens, then every 5 minutes; one project at a time.
- Whether a project is still deleted, and its age, are read in the same transaction that removes anything. Version data is not read inside it.
- The sweep compresses nothing. No database version change, no new dependency.
- Logic in `app/lib`; editor and viewer code do not import each other.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

- A project restored while it is being swept: nothing of it is removed (Task 2).
- One project that fails: the others are still swept (Task 2).
- Sweeps every 5 minutes with nothing to prune: no version data is read (Task 2).
- A project removed while the library shows it: it leaves the list without a reload or an error (Task 3, browser).
- The editor page is left: the timer stops (Task 3).

---

### Task 1: What a deleted project keeps

**Files:**
- Modify: `app/lib/editor/retention.ts`
- Test: `app/lib/editor/retention.test.ts`

**Interfaces:**
- Consumes: `VersionTime` (same file).
- Produces: `deletedKeepCount(ageMs: number): number` (`Infinity`, 10, 1 or 0) and `versionsBeyondLatest(versions: VersionTime[], count: number, currentId?: number): number[]` (the IDs to delete, `count` at least 1).

- [ ] **Step 1: Write the failing test**

Add to `retention.test.ts`, importing the two functions:

```ts
describe('deleted project retention', () => {
  const DAY = 24 * 60 * 60 * 1000;

  it.each([
    [-1, Infinity],
    [0, Infinity],
    [10 * DAY - 1, Infinity],
    [10 * DAY, 10],
    [21 * DAY - 1, 10],
    [21 * DAY, 1],
    [30 * DAY - 1, 1],
    [30 * DAY, 0],
  ])('at an age of %i ms keeps %s versions', (age, count) => {
    expect(deletedKeepCount(age)).toBe(count);
  });

  it('drops all but the latest versions, in any order', () => {
    const versions = list(at(1), at(3), at(2), at(4));
    expect(versionsBeyondLatest(versions, 2).sort()).toEqual([1, 3]);
    expect(versionsBeyondLatest(versions, 10)).toEqual([]);
  });

  it('counts the current version among those kept', () => {
    const versions = list(at(1), at(3), at(2));
    expect(versionsBeyondLatest(versions, 1, 1).sort()).toEqual([2, 3]);
    expect(versionsBeyondLatest(versions, 2, 1)).toEqual([3]);
  });
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `yarn vitest run app/lib/editor/retention.test.ts`
Expected: the new tests FAIL, the functions do not exist.

- [ ] **Step 3: Implement both functions**

- [ ] **Step 4: Run it and see it pass**

Run: `yarn vitest run app/lib/editor/retention.test.ts`
Expected: all PASS.

- [ ] **Step 5: Commit** as `feat(editor): decide what a deleted project keeps`

---

### Task 2: The sweep

**Files:**
- Modify: `app/lib/editor/maintenance.ts`
- Test: `app/lib/editor/maintenance.test.ts`

**Interfaces:**
- Consumes: `deletedKeepCount`, `versionsBeyondLatest` (Task 1).
- Produces: `sweepDeletedProjects(db: AppDb, now = new Date()): Promise<void>`.

- [ ] **Step 1: Write the failing tests**

Add to `maintenance.test.ts` (it already has `project()`, three versions, and `versions(id)`), importing `deleteProject`, `restoreProject` and `sweepDeletedProjects`:

```ts
describe('sweeping deleted projects', () => {
  const NOW = new Date(2026, 2, 1);
  const daysAgo = (days: number) =>
    new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

  const deletedFor = async (days: number, extra = 0) => {
    const id = await project();
    let { version } = await openProject(db, id);
    for (let i = 0; i < extra; i++) {
      at(12, i);
      version = await saveVersion(db, version, DefaultProject, {
        forceNew: true,
      });
    }
    await deleteProject(db, id);
    await db.editor_projects.update(id, { deletedAt: daysAgo(days) });
    return id;
  };
  const stored = (id: number) => db.editor_projects.get(id);

  it.each([
    [9, 12],
    [10, 10],
    [21, 1],
  ])('after %i days keeps %i versions', async (days, count) => {
    const id = await deletedFor(days, 9);
    const newest = (await versions(id)).slice(-count);

    await sweepDeletedProjects(db, NOW);

    expect(await versions(id)).toEqual(newest);
    expect((await stored(id))!.currentVersionId).toBe(newest.at(-1)!.id);
  });

  it('removes a project and its versions after 30 days', async () => {
    const gone = await deletedFor(30);
    const empty = await deletedFor(31);
    await db.editor_projects_versions.where('projectId').equals(empty).delete();
    const kept = await project();

    await sweepDeletedProjects(db, NOW);

    expect(await stored(gone)).toBeUndefined();
    expect(await stored(empty)).toBeUndefined();
    expect(await versions(gone)).toEqual([]);
    expect(await versions(kept)).toHaveLength(3);
    expect(await stored(kept)).toBeDefined();
  });

  it('starts the count for a deletion without a date', async () => {
    const id = await deletedFor(40);
    await db.editor_projects.update(id, { deletedAt: undefined });

    await sweepDeletedProjects(db, NOW);

    expect((await stored(id))!.deletedAt).toEqual(NOW);
    expect(await versions(id)).toHaveLength(3);
  });

  it('leaves a project restored during the sweep alone', async () => {
    const id = await deletedFor(21);
    const table = db.editor_projects_versions;
    const get = table.get.bind(table);
    vi.spyOn(table, 'get').mockImplementationOnce((async (key: number) => {
      await restoreProject(db, id);
      return get(key);
    }) as any);

    await sweepDeletedProjects(db, NOW);

    expect((await stored(id))!.deleted).toBeUndefined();
    expect(await versions(id)).toHaveLength(3);
  });

  it('goes on after a project that fails', async () => {
    const first = await deletedFor(21);
    const second = await deletedFor(21);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(db.editor_projects_versions, 'get').mockImplementationOnce(() => {
      throw new Error('broken');
    });

    await sweepDeletedProjects(db, NOW);

    expect(await versions(first)).toHaveLength(3);
    expect(await versions(second)).toHaveLength(1);
    expect(log).toHaveBeenCalledTimes(1);
  });

  it('reads no version data when there is nothing to prune', async () => {
    await deletedFor(5);
    const id = await deletedFor(21);
    await sweepDeletedProjects(db, NOW);
    const read = vi.fn((version) => version);
    db.editor_projects_versions.hook('reading', read);

    await sweepDeletedProjects(db, NOW);

    expect(read).not.toHaveBeenCalled();
    expect(await versions(id)).toHaveLength(1);
  });
});
```

The last assertion reads through the hook, so it comes after the `read` check.

- [ ] **Step 2: Run them and see them fail**

Run: `yarn vitest run app/lib/editor/maintenance.test.ts`
Expected: the new tests FAIL, `sweepDeletedProjects` does not exist.

- [ ] **Step 3: Implement `sweepDeletedProjects`**

- Move the loop in `prune` that collects `VersionTime`s into `versionTimes(db, projectId)`, and use it in both places.
- Take the IDs of projects with `deleted` set, then handle each in turn, inside its own `try`, logging a failure with `console.error`.
- Read version times only if the age keeps a finite, non-zero count and the project has more versions than that (`count()`), outside the write transaction.
- In one `rw` transaction over both tables: re-read the project and return unless it is still `deleted`; with no `deletedAt`, set it to `now` and return; work out the count from the age. At 0, `bulkDelete` the project's version keys and delete the project; otherwise delete `versionsBeyondLatest(...)`.

- [ ] **Step 4: Run them and see them pass**

Run: `yarn vitest run app/lib/editor/maintenance.test.ts`
Expected: all PASS.

- [ ] **Step 5: Commit** as `feat(editor): sweep deleted projects`

---

### Task 3: Sweeping from the editor page

**Files:**
- Modify: `app/composables/editor/useVersionMaintenance.ts`
- Modify: `app/workers/editor/maintenance.worker.ts`
- Modify: `app/pages/editor.vue`
- Modify: `docs/v2-features.md`, `docs/architecture.md`
- Test: `app/composables/editor/useVersionMaintenance.test.ts`

**Interfaces:**
- Consumes: `sweepDeletedProjects` (Task 2).
- Produces: `startDeletedSweep(): () => void` — sweeps at once and every 5 minutes; the returned function stops it. The worker's messages are `{ projectId: number }` or `{ sweep: true }`; export the type as `MaintenanceMessage` from the composable and import it in the worker with `import type`.

- [ ] **Step 1: Write the failing test**

Add to the existing `describe`, and call `vi.useRealTimers()` in `afterEach`:

```ts
it('asks for a sweep at once, then every 5 minutes, until stopped', async () => {
  vi.useFakeTimers();
  const post = vi.fn();
  vi.stubGlobal(
    'Worker',
    class {
      postMessage = post;
      addEventListener() {}
    },
  );
  const { startDeletedSweep } = await load();

  const stop = startDeletedSweep();
  expect(post.mock.calls).toEqual([[{ sweep: true }]]);
  vi.advanceTimersByTime(5 * 60 * 1000 - 1);
  expect(post).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(1);
  expect(post).toHaveBeenCalledTimes(2);
  stop();
  vi.advanceTimersByTime(60 * 60 * 1000);
  expect(post).toHaveBeenCalledTimes(2);
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `yarn vitest run app/composables/editor/useVersionMaintenance.test.ts`
Expected: FAIL, `startDeletedSweep` is not a function.

- [ ] **Step 3: Implement it**

The composable sends both kinds of message through one function with the existing error handling. The worker adds the sweep to the same promise chain, so it never runs beside other maintenance. `editor.vue` starts the sweep in `onMounted` and stops it in `onUnmounted`.

- [ ] **Step 4: Run all checks**

Run: `yarn test && yarn check && yarn lint && yarn build`
Expected: all pass, except the lint error in `vitest.config.ts` that `master` already has.

- [ ] **Step 5: Check in a browser**

Run `yarn preview --port 4173` and open `/cyoa-editor/editor`. Create three projects, save each a few times, and delete them. In IndexedDB `cyoa-editor` → `editor_projects`, set their `deletedAt` to 15, 25 and 35 days ago, then reload. Expected: with "Show deleted projects" on, the first two remain (the second with one version) and the third is gone; no console errors. Then, without reloading, set the first one's `deletedAt` to 35 days ago and wait for the next sweep (5 minutes): it leaves the list on its own. Stop the server.

- [ ] **Step 6: Update the docs**

In `docs/v2-features.md`, "Prune old data" becomes `[Done]` and states the deleted-project rules. In `docs/architecture.md`, add them under Data Persistence.

- [ ] **Step 7: Commit** as `feat(editor): prune deleted projects in the background`
