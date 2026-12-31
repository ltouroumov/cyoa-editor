# Version History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** List an editor project's saved versions with their time and size, and restore one.

**Architecture:** Each version row stores its page and choice counts; the maintenance worker fills in the missing ones. `library.ts` lists and restores; the save scheduler gains a way to replace the open project with no save running; a modal opened from the library and the editor menu shows the list.

**Tech Stack:** Nuxt 4, Dexie 4, PrimeVue 4 `DynamicDialog`, date-fns 4, Web Worker, Vitest with `fake-indexeddb`.

**Spec:** `docs/superpowers/specs/2026-12-31-version-history-design.md`

## Global Constraints

- A version's time is `updatedAt`, else `createdAt`.
- Restore adds a **new** current version; no existing version is changed.
- Restore moves "Last Modified" and the revision on; project details are untouched.
- Counts are not indexed: no database version change. No new dependency.
- Counting never changes a version's time, `version` counter or data.
- Opening the history only counts; it never prunes.
- Logic in `app/lib`; `lib` never imports from `composables`; editor and viewer code do not import each other.
- Tests: `yarn test <file>`. Before each commit: `yarn lint` passes.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

- A save comes due, or a form edit lands, while restoring: the restored version must stay current (Task 4).
- Rows or choices deleted earlier leave orphaned objects in the data: they must not be counted (Task 1).
- The chosen version was pruned while the modal was open: a clear error, nothing changed (Task 2).
- A version is written while it is being counted: the stale counts are discarded (Task 3).
- One damaged version: the others still get counted (Task 3).

---

### Task 1: Counts on every save

**Files:**
- Modify: `app/lib/shared/tables/editor_projects.ts`, `app/lib/editor/versionData.ts`, `app/lib/editor/library.ts` (`addVersion`, `updateVersion`), `docs/superpowers/specs/2026-12-31-version-history-design.md`
- Test: `app/lib/editor/versionData.test.ts`, `app/lib/editor/library.test.ts`

**Interfaces:**
- Produces: `type VersionCounts = { pages: number; choices: number }` and `EditorProjectVersion.counts?: VersionCounts` (in `editor_projects.ts`); `countContent(data: Project): VersionCounts` (in `versionData.ts`).

- [ ] **Step 1: Write the failing tests**

`versionData.test.ts` (import `countContent`, `BACKPACK_PAGE_ID` and `ObjectType`):

```ts
it('counts the pages and choices still in the project', () => {
  const data = structuredClone(DefaultProject);
  const { objects, children } = data.content;
  const add = (id: string, type: ObjectType, parent?: string) => {
    objects[id] = { id, type, name: id } as any;
    if (parent) (children[parent] ??= []).push({ id });
  };
  add('row', ObjectType.row, '@default');
  add('a', ObjectType.choice, 'row');
  add('addon', ObjectType.addon, 'a');
  add('kept', ObjectType.row, BACKPACK_PAGE_ID);
  add('b', ObjectType.choice, 'kept');
  // Left behind by a deletion: nothing links to them.
  add('gone', ObjectType.row);
  add('c', ObjectType.choice, 'gone');

  expect(countContent(data)).toEqual({ pages: 1, choices: 2 });
});
```

`library.test.ts`:

```ts
it('stores counts with every write of a version', async () => {
  const id = await createProject(db, 'A');
  const { version } = await openProject(db, id);
  const stored = async (versionId: number) =>
    (await db.editor_projects_versions.get(versionId))!.counts;
  expect(await stored(version.id)).toEqual({ pages: 1, choices: 0 });

  const data = structuredClone(DefaultProject);
  data.content.objects['p'] = { id: 'p', type: 'page', name: 'P' } as any;
  data.content.children['@root']!.push({ id: 'p' });
  const updated = await saveVersion(db, version, data);
  expect(updated.id).toBe(version.id);
  expect(await stored(version.id)).toEqual({ pages: 2, choices: 0 });

  const added = await saveVersion(db, updated, DefaultProject, {
    forceNew: true,
  });
  expect(await stored(added.id)).toEqual({ pages: 1, choices: 0 });
});
```

- [ ] **Step 2: Run `yarn test versionData library`** — expect FAIL (`countContent` missing, counts `undefined`).

- [ ] **Step 3: Implement.** `countContent` walks `content.children` from `'@root'`, skipping ids already seen, and counts the objects of type `page` and `choice`; the page `config.backpack.page` is not counted (its contents are). `addVersion` and `updateVersion` write `counts` and return it.

- [ ] **Step 4: Run `yarn test versionData library`** — expect PASS.

- [ ] **Step 5: In the spec**, replace "Counts are pages and choices; addons are not choices." with "Counts are pages and choices still linked into the project; addons are not choices, and the backpack page is not a page (my call)."

- [ ] **Step 6: Commit** `feat(editor): store page and choice counts with versions`

---

### Task 2: List and restore versions

**Files:**
- Modify: `app/lib/editor/library.ts`
- Test: `app/lib/editor/library.test.ts`

**Interfaces:**
- Consumes: `VersionCounts`, `EditorProjectVersion.counts`.
- Produces, in `library.ts`:
  - `type VersionEntry = { id: number; savedAt: Date; counts?: VersionCounts; isCurrent: boolean }`
  - `listVersions(db: AppDb, projectId: number): Promise<VersionEntry[]>`: newest first, ties by higher id.
  - `restoreVersion(db: AppDb, projectId: number, versionId: number): Promise<{ project: EditorProject; version: EditorProjectVersion; data: Project }>`
  - `groupByDay(versions: VersionEntry[], now: Date): { label: string; versions: VersionEntry[] }[]`: labels `Today`, `Yesterday`, else `yyyy-MM-dd`; local days; input order kept.

- [ ] **Step 1: Write the failing tests**

```ts
describe('version history', () => {
  const at = (day: number, hour: number) =>
    vi.setSystemTime(new Date(2026, 0, day, hour));

  /** Version 'old' on day 1, then the default content, current, on day 2. */
  const twoVersions = async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    at(1, 9);
    const id = await createProject(db, 'A');
    let { version } = await openProject(db, id);
    version = await saveVersion(db, version, rename(DefaultProject, 'old'));
    const oldId = version.id;
    at(2, 9);
    version = await saveVersion(db, version, DefaultProject);
    at(3, 9);
    return { id, oldId, currentId: version.id };
  };
  const row = (id: number) => db.editor_projects_versions.get(id);

  it('lists versions newest first, without their data', async () => {
    const { id, oldId, currentId } = await twoVersions();
    const counts = { pages: 1, choices: 0 };
    expect(await listVersions(db, id)).toEqual([
      { id: currentId, savedAt: new Date(2026, 0, 2, 9), counts, isCurrent: true },
      { id: oldId, savedAt: new Date(2026, 0, 1, 9), counts, isCurrent: false },
    ]);
  });

  it('restores as a new current version', async () => {
    const { id, oldId, currentId } = await twoVersions();
    await updateDetails(db, id, { name: 'Renamed', tags: ['t'] });
    const before = [await row(oldId), await row(currentId)];
    const { currentVersion } = (await db.editor_projects.get(id))!;

    const restored = await restoreVersion(db, id, oldId);

    expect([await row(oldId), await row(currentId)]).toEqual(before);
    expect([oldId, currentId]).not.toContain(restored.version.id);
    expect(restored.data).toEqual(rename(DefaultProject, 'old'));
    expect(restored.project).toMatchObject({
      name: 'Renamed',
      tags: ['t'],
      currentVersionId: restored.version.id,
      currentVersion: currentVersion + 1,
      updatedAt: new Date(2026, 0, 3, 9),
    });
    expect((await openProject(db, id)).data).toEqual(restored.data);
  });

  it('restores compressed data in an older shape', async () => {
    const { id, oldId } = await twoVersions();
    const old: any = structuredClone(DefaultProject);
    delete old.formatVersion;
    await db.editor_projects_versions.update(oldId, {
      data: await compressData(old),
    });
    const { data } = await restoreVersion(db, id, oldId);
    expect(data.formatVersion).toBe(2);
  });

  it('changes nothing when a version cannot be restored', async () => {
    const { id, oldId, currentId } = await twoVersions();
    const other = await createProject(db, 'B');
    const foreign = (await openProject(db, other)).version.id;
    await db.editor_projects_versions.update(oldId, {
      data: new Blob(['broken']),
    });
    const before = await db.editor_projects.get(id);
    const count = await db.editor_projects_versions.count();

    // Damaged, another project's, and pruned away.
    for (const versionId of [oldId, foreign, 999]) {
      await expect(restoreVersion(db, id, versionId)).rejects.toThrow(
        LibraryError,
      );
    }
    await deleteProject(db, id);
    await expect(restoreVersion(db, id, currentId)).rejects.toThrow(
      LibraryError,
    );
    await expect(listVersions(db, id)).rejects.toThrow(LibraryError);

    expect(await db.editor_projects.get(id)).toMatchObject({
      currentVersionId: before!.currentVersionId,
      currentVersion: before!.currentVersion,
    });
    expect(await db.editor_projects_versions.count()).toBe(count);
  });

  it('groups versions by local day', () => {
    const entry = (id: number, day: number, hour: number) => ({
      id,
      savedAt: new Date(2026, 0, day, hour),
      isCurrent: false,
    });
    const groups = groupByDay(
      [entry(4, 10, 0), entry(3, 9, 23), entry(2, 9, 1), entry(1, 7, 12)],
      new Date(2026, 0, 10, 12),
    );
    expect(groups.map((g) => [g.label, g.versions.map((v) => v.id)])).toEqual([
      ['Today', [4]],
      ['Yesterday', [3, 2]],
      ['2026-01-07', [1]],
    ]);
  });
});
```

- [ ] **Step 2: Run `yarn test library`** — expect FAIL (functions missing).

- [ ] **Step 3: Implement the three functions.** `listVersions` reads one row at a time (by primary key), as `versionTimes` in `maintenance.ts` does, so large uncompressed rows are not all held at once. `restoreVersion` checks the project and that the version is this project's, reads with `readData` outside any transaction, then in one `writing` transaction re-checks the project, adds the version and updates the project.

- [ ] **Step 4: Run `yarn test library`** — expect PASS.

- [ ] **Step 5: Commit** `feat(editor): list and restore project versions`

---

### Task 3: Count old versions in the worker

**Files:**
- Modify: `app/lib/editor/maintenance.ts`, `app/workers/editor/maintenance.worker.ts`, `app/composables/editor/useVersionMaintenance.ts`
- Test: `app/lib/editor/maintenance.test.ts`, `app/composables/editor/useVersionMaintenance.test.ts`

**Interfaces:**
- Consumes: `countContent`.
- Produces: `countVersions(db: AppDb, projectId: number, count = countContent): Promise<void>`; `requestVersionCounts(projectId: number): void`, sending `{ count: projectId }` (added to `MaintenanceMessage`).

- [ ] **Step 1: Write the failing tests**

`maintenance.test.ts`, in `describe('version maintenance')`:

```ts
const uncount = (id: number) =>
  db.editor_projects_versions
    .where('projectId')
    .equals(id)
    .modify((v) => {
      delete v.counts;
    });
const counts = { pages: 1, choices: 0 };

it('counts old versions and changes nothing else', async () => {
  const id = await project();
  const [first] = await versions(id);
  await db.editor_projects_versions.update(first!.id, {
    data: await compressData(DefaultProject),
  });
  await uncount(id);
  const before = await versions(id);

  await countVersions(db, id);

  const after = await versions(id);
  expect(after).toHaveLength(3);
  expect(after.map((v) => v.counts)).toEqual([counts, counts, counts]);
  expect(after.map(({ counts: _, data: _d, ...rest }) => rest)).toEqual(
    before.map(({ data: _d, ...rest }) => rest),
  );
});

it('counts past a damaged version', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const id = await project();
  await uncount(id);
  const [, second] = await versions(id);
  await db.editor_projects_versions.update(second!.id, {
    data: new Blob(['broken']),
  });
  await countVersions(db, id);
  expect((await versions(id)).map((v) => v.counts)).toEqual([
    counts,
    undefined,
    counts,
  ]);
});

it('discards counts of a version written meanwhile', async () => {
  const id = await project();
  await uncount(id);
  const newest = (await versions(id)).at(-1)!;
  let written = false;
  await countVersions(db, id, (data) => {
    // Runs before the counting transaction opens, so this write lands first.
    if (!written) {
      written = true;
      void db.editor_projects_versions.update(newest.id, {
        updatedAt: new Date(2030, 0, 1),
      });
    }
    return countContent(data);
  });
  expect((await versions(id)).at(-1)!.counts).toBeUndefined();
});

it('counts during the usual run', async () => {
  const id = await project();
  await uncount(id);
  await maintainVersions(db, id);
  expect((await versions(id)).map((v) => v.counts)).toEqual([counts, counts]);
});
```

`useVersionMaintenance.test.ts`:

```ts
it('asks for counts without asking for pruning', async () => {
  const post = vi.fn();
  vi.stubGlobal(
    'Worker',
    class {
      postMessage = post;
      addEventListener() {}
    },
  );
  const { requestVersionCounts } = await load();
  requestVersionCounts(3);
  expect(post.mock.calls).toEqual([[{ count: 3 }]]);
});
```

- [ ] **Step 2: Run `yarn test maintenance useVersionMaintenance`** — expect FAIL (functions missing).

- [ ] **Step 3: Implement.** `countVersions` goes newest first, one row at a time, skipping rows that have `counts`; it reads with `upgradeProject(await readVersionData(...))`, and writes only `{ counts }` in a transaction after checking `version` and `updatedAt` are unchanged, as `compressVersion` does. A failure is logged and the loop continues. `maintainVersions` calls it after `prune` and before compressing, so uncompressed data is not decompressed. The worker handles `'count' in data` with `countVersions`.

- [ ] **Step 4: Run `yarn test maintenance useVersionMaintenance`** — expect PASS.

- [ ] **Step 5: Commit** `feat(editor): count old versions in the background`

---

### Task 4: Restore with the project open

**Files:**
- Modify: `app/lib/editor/autoSave.ts`, `app/composables/editor/useEditorAutoSave.ts`, `app/composables/editor/useEditorLibrary.ts`
- Test: `app/lib/editor/autoSave.test.ts`

**Interfaces:**
- Consumes: `restoreVersion` from `library.ts`, `requestVersionMaintenance`.
- Produces:
  - Scheduler method `replace(work: () => Promise<void>): Promise<boolean>`: flushes; `false` if that fails, without running `work`; otherwise runs `work` as the running save, so saves requested meanwhile wait for it. On success the project counts as saved. An error from `work` is rethrown, and the scheduler stays usable.
  - `useEditorLibrary().restoreVersion(projectId: number, versionId: number): Promise<void>`
  - `useEditorAutoSave().restoreVersion(projectId: number, versionId: number): Promise<boolean>`

- [ ] **Step 1: Write the failing tests** (using the file's `setup`, which returns `scheduler`, `calls`, `edit`, `finish`)

```ts
describe('replacing the open project', () => {
  it('saves first, and does nothing when that fails', async () => {
    const { scheduler, edit, finish } = setup();
    const work = vi.fn(async () => {});
    edit();
    const done = scheduler.replace(work);
    expect(work).not.toHaveBeenCalled();
    await finish(new Error('full'));
    expect(await done).toBe(false);
    expect(work).not.toHaveBeenCalled();
  });

  it('holds saves back until the work is done, then counts as saved', async () => {
    const { scheduler, calls, edit } = setup();
    let release!: () => void;
    const done = scheduler.replace(
      () => new Promise<void>((resolve) => (release = resolve)),
    );
    await vi.advanceTimersByTimeAsync(0);
    edit();
    void scheduler.save();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(calls).toEqual([]);
    release();
    expect(await done).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    // The queued save runs afterwards, on what replaced the project.
    expect(calls).toEqual([{ manual: true }]);
  });

  it('counts an edit of the replaced project as saved', async () => {
    const { scheduler, edit } = setup();
    await scheduler.replace(async () => edit());
    expect(scheduler.isDirty()).toBe(false);
  });

  it('passes on a failure and keeps saving', async () => {
    const { scheduler, calls, edit } = setup();
    await expect(
      scheduler.replace(() => Promise.reject(new Error('gone'))),
    ).rejects.toThrow('gone');
    edit();
    void scheduler.save();
    expect(calls).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run `yarn test autoSave`** — expect FAIL (`replace` is not a function).

- [ ] **Step 3: Implement `replace`.** The promise stored in `running` must never reject (a queued save chains on it with `then`): capture the error, resolve `false`, rethrow from `replace`.

- [ ] **Step 4: Run `yarn test autoSave`** — expect PASS.

- [ ] **Step 5: Wire the composables.**
  - `useEditorLibrary().restoreVersion` calls the library function, then `requestVersionMaintenance(projectId)`. If that project is open, inside `editorStore.withLoadingState`: `editorStore.clearStack('content')`, `await nextTick()` (so open forms unmount first), `projectStore.importData(data)`, then set `editorStore.project` and `editorStore.version`.
  - `useEditorAutoSave().restoreVersion`: for the open project, `scheduler.replace(() => $library.restoreVersion(...))`; otherwise call the library composable and return `true`.

- [ ] **Step 6: Run `yarn test && yarn lint && yarn check`** — expect all to pass.

- [ ] **Step 7: Commit** `feat(editor): restore a version of the open project safely`

---

### Task 5: The history window

**Files:**
- Create: `app/components/editor/library/VersionHistoryDialog.vue`, `app/composables/editor/useVersionHistoryDialog.ts`
- Modify: `app/components/editor/library/LibraryTable.vue`, `app/components/editor/menu/EditorMenuBar.vue`, `docs/v2-features.md`

**Interfaces:**
- Consumes: `listVersions`, `groupByDay`, `VersionEntry`, `requestVersionCounts`, `useEditorAutoSave().restoreVersion`.
- Produces: `useVersionHistoryDialog().openHistory(project: EditorProject): void`.

- [ ] **Step 1: The opener**, following `useProjectDetailsDialog.ts`: `data: { project }`, `modal: true`, header `Version history: <name>`, width `80vw`, height `80vh`, breakpoint `768px: 95vw`.

- [ ] **Step 2: The dialog.**
  - `useLiveQuery` on `listVersions`; on error, toast `Could not read the version history`. Calls `requestVersionCounts(project.id)` when opened.
  - Rows grouped with `groupByDay`. Each row: time `HH:mm`; `N page(s) · N choice(s)` when counted, nothing otherwise; a `Current` tag, or a `Restore` button.
  - Restore confirms with `$confirm.require` (group `modal`): header `Restore version`, message `Restore the version of <yyyy-MM-dd HH:mm>? Your current version stays in the history.`, accept `Restore`, reject `Cancel`.
  - While restoring, every Restore button is disabled.
  - On `true`: toast `Version restored` and close. On `false`: stay open (the save failure has its own toast). On a thrown error: toast `Could not restore the version` with its message.

- [ ] **Step 3: The entry points.**
  - `LibraryTable.vue`: an `IconButton` after Export, shown when `!item.deleted && item.currentVersionId`, icon `iconify solar--history-line-duotone`, title `Version history`.
  - `EditorMenuBar.vue`: a `MenuItem` `Version History` under `Project Details`, same icon; closes the drawer, then `openHistory(editorStore.project!)`.

- [ ] **Step 4: Docs.** In `docs/v2-features.md`, set "Version history" to `[Done]` with the note "Browse and restore from the library or the editor menu".

- [ ] **Step 5: Run `yarn test && yarn lint && yarn check && yarn build`** — expect all to pass.

- [ ] **Step 6: Browser run** on `yarn preview`, with `docs/tmp/project-v17.json` imported:
  - Save twice with a change in between; the history lists both with counts.
  - In the editor, delete a row and, without saving, restore the earlier version: the row is back, the screen is the content root, and it survives a reload.
  - Restore the version that was current before: the deletion is back.
  - Restore from the library; "Last Modified" and the revision move on.
  - No console errors.

- [ ] **Step 7: Commit** `feat(editor): browse and restore version history`
