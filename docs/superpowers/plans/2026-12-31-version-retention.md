# Version Pruning and Compression Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prune an editor project's old versions and compress the ones kept, without blocking the editor.

**Architecture:** Pure rules in `retention.ts` pick what to delete; `maintenance.ts` applies them and compresses, given a database; a Web Worker wraps it and is started after a save that creates a new version. All reads of version data go through `versionData.ts`.

**Tech Stack:** Nuxt 4, Dexie 4, `CompressionStream`, Vite Web Worker, Vitest with `fake-indexeddb`.

**Spec:** `docs/superpowers/specs/2026-12-31-version-retention-design.md`

## Global Constraints

- Recent: every version from the hour before the latest one, the boundary included.
- Hourly: the next 20 hourly versions, the last save of each hour.
- Daily: the next 30 daily versions, the last save of each day.
- No age limit; counted from the latest version, never from today; local time zone.
- A version's time is `updatedAt`, else `createdAt`.
- The project's current version is always kept and never compressed.
- No database version change. No new dependency.
- Logic in `app/lib`; `lib` never imports from `composables`; editor and viewer code do not import each other.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

- Another tab writes a version while it is being compressed: the newer data must survive (Task 3).
- The worker cannot start: the save still succeeds (Task 4).
- The current version is compressed (stale tab): open, clone and export still work (Task 2).
- A damaged compressed version: the user gets "cannot be read", not a raw error (Task 2).
- Versions saved before this change (no `updatedAt`, old data shape): pruned and compressed, still readable (Task 3).

---

### Task 1: Retention rules

**Files:**
- Create: `app/lib/editor/retention.ts`
- Test: `app/lib/editor/retention.test.ts`

**Interfaces:**
- Produces: `type VersionTime = { id: number; time: Date }` and `versionsToDelete(versions: VersionTime[], currentId?: number): number[]`. Input may be in any order.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from 'vitest';

import { type VersionTime, versionsToDelete } from '~/lib/editor/retention';

const at = (day: number, hour = 12, minute = 0) =>
  new Date(2026, 0, day, hour, minute);
const list = (...times: Date[]): VersionTime[] =>
  times.map((time, i) => ({ id: i + 1, time }));
const deleted = (versions: VersionTime[], currentId?: number) =>
  versionsToDelete(versions, currentId).sort((a, b) => a - b);

describe('version retention', () => {
  it('keeps the last hour whole, then the last save of an hour', () => {
    const versions = list(
      at(1, 11, 0),
      at(1, 10, 30),
      at(1, 10, 0),
      at(1, 9, 59),
      at(1, 9, 10),
    );
    expect(deleted(versions)).toEqual([5]);
  });

  it('counts versions, not age', () => {
    // One save a week: 1 recent, 20 hourly, 30 daily.
    const versions = list(
      ...Array.from({ length: 60 }, (_, i) => at(1 - 7 * i)),
    );
    expect(deleted(versions)).toEqual([52, 53, 54, 55, 56, 57, 58, 59, 60]);
  });

  it('hands the rest of a day from the hourly rule to the daily one', () => {
    // Hours 22 and 21 are recent, 20 down to 1 are the 20 hourly ones.
    const hours = Array.from({ length: 22 }, (_, i) => at(2, 22 - i));
    const versions = list(
      ...hours,
      at(2, 0, 30), // 23: newest left of day 2
      at(2, 0, 0), // 24
      at(1, 15), // 25: last of day 1
      at(1, 9), // 26
    );
    expect(deleted(versions)).toEqual([24, 26]);
  });

  it('keeps the current version', () => {
    const versions = list(at(1, 11), at(1, 9, 30), at(1, 9, 10));
    expect(deleted(versions)).toEqual([3]);
    expect(deleted(versions, 3)).toEqual([]);
  });

  it('takes any order, and nothing', () => {
    const versions = list(at(1, 9, 10), at(1, 11), at(1, 9, 30));
    expect(deleted(versions)).toEqual([1]);
    expect(deleted([])).toEqual([]);
  });

  it('keeps the same versions when run after every save', () => {
    const all = list(
      ...Array.from(
        { length: 3000 },
        (_, i) => new Date(at(1).getTime() + i * 37 * 60_000),
      ),
    );
    let kept: VersionTime[] = [];
    for (const version of all) {
      kept.push(version);
      const gone = new Set(versionsToDelete(kept));
      kept = kept.filter((v) => !gone.has(v.id));
    }
    const once = new Set(versionsToDelete(all));
    expect(kept).toEqual(all.filter((v) => !once.has(v.id)));
  });
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `yarn vitest run app/lib/editor/retention.test.ts`
Expected: FAIL, `retention` cannot be resolved.

- [ ] **Step 3: Implement `versionsToDelete`**

Export nothing else but `VersionTime`; keep 1 hour, 20 and 30 as named constants. Walk the versions newest first; the first is the latest:

```
if latest - time <= 1 hour      keep
else if hour(time) == lastHour  delete
else if hourly < 20             keep; lastHour = hour(time); hourly++
else if day(time) == lastDay    delete
else if daily < 30              keep; lastDay = day(time); daily++
else                            delete
```

`hour` and `day` are built from local date parts, year and month included. `currentId` is never returned.

- [ ] **Step 4: Run it and see it pass**

Run: `yarn vitest run app/lib/editor/retention.test.ts`
Expected: 6 tests PASS.

- [ ] **Step 5: Commit** as `feat(editor): choose which project versions to keep`

---

### Task 2: Reading compressed versions

**Files:**
- Create: `app/lib/editor/versionData.ts`
- Modify: `app/lib/shared/tables/editor_projects.ts` (`data` becomes `Project | Blob`)
- Modify: `app/lib/editor/library.ts` (`openProject`, `cloneProject`, `exportProject`)
- Modify: `app/components/debug/IndexedDbExplorer.vue` (size column of `editor_projects_versions`)
- Test: `app/lib/editor/versionData.test.ts`, `app/lib/editor/library.test.ts`

**Interfaces:**
- Produces: `compressData(data: Project): Promise<Blob>` (gzip of the JSON) and `readVersionData(data: unknown): Promise<unknown>` (a `Blob` is decompressed and parsed; anything else is returned as it is).

- [ ] **Step 1: Write the failing tests**

`versionData.test.ts`:

```ts
import { describe, expect, it } from 'vitest';

import { DefaultProject } from '~/lib/editor/defaults';
import { compressData, readVersionData } from '~/lib/editor/versionData';

describe('version data', () => {
  it('reads back what it compressed', async () => {
    const blob = await compressData(DefaultProject);
    expect(blob.size).toBeLessThan(JSON.stringify(DefaultProject).length);
    expect(await readVersionData(blob)).toEqual(DefaultProject);
  });

  it('passes uncompressed data through', async () => {
    expect(await readVersionData(DefaultProject)).toBe(DefaultProject);
  });
});
```

Add to `library.test.ts`:

```ts
const compressCurrent = async (id: number) => {
  const { version, data } = await openProject(db, id);
  await db.editor_projects_versions.update(version.id, {
    data: await compressData(rename(data, 'packed')),
  });
  return version;
};

it('opens, clones and exports a compressed current version', async () => {
  const id = await createProject(db, 'A');
  await compressCurrent(id);
  const name = (data: Project) => data.content.objects['@default']!.name;

  expect(name((await openProject(db, id)).data)).toBe('packed');
  const copy = await openProject(db, await cloneProject(db, id));
  expect(name(copy.data)).toBe('packed');
  const file = JSON.parse((await exportProject(db, id)).content);
  expect(file.content.objects['@default'].name).toBe('packed');
});

it('says when a compressed version is damaged', async () => {
  const id = await createProject(db, 'A');
  const version = await compressCurrent(id);
  await db.editor_projects_versions.update(version.id, {
    data: new Blob(['not gzip']),
  });
  for (const read of [openProject, cloneProject, exportProject]) {
    await expect(read(db, id)).rejects.toThrow(
      'The saved data of this project cannot be read.',
    );
  }
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `yarn vitest run app/lib/editor`
Expected: FAIL, `versionData` cannot be resolved.

- [ ] **Step 3: Implement `versionData.ts`**

Use `CompressionStream('gzip')` and `DecompressionStream('gzip')` through `Blob.stream()` and `Response`. It must import nothing from Vue or Nuxt, as the worker uses it.

- [ ] **Step 4: Route the library's reads through it**

`readData` in `library.ts` becomes async: it calls `readVersionData`, then `upgradeProject`, and turns a failure of either into the existing "cannot be read" `LibraryError` (`ImportError` still passes through). In `cloneProject`, read the version data **before** the write transaction: a transaction closes itself while a stream is awaited, and `copyData` of a `Blob` gives `{}`. Clone therefore stores upgraded data, which is fine.

- [ ] **Step 5: Fix the debug explorer's size**

For a `Blob`, use `value.size`, since `JSON.stringify` of it is `{}`.

- [ ] **Step 6: Run the tests and see them pass**

Run: `yarn test && yarn check`
Expected: all tests PASS, no type errors.

- [ ] **Step 7: Commit** as `feat(editor): read compressed project versions`

---

### Task 3: Maintaining one project's versions

**Files:**
- Create: `app/lib/editor/maintenance.ts`
- Test: `app/lib/editor/maintenance.test.ts`

**Interfaces:**
- Consumes: `versionsToDelete`, `VersionTime` (Task 1); `compressData`, `readVersionData` (Task 2).
- Produces: `maintainVersions(db: AppDb, projectId: number, compress = compressData): Promise<void>`. `compress` is there for the tests.

- [ ] **Step 1: Write the failing test**

```ts
import 'fake-indexeddb/auto';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DefaultProject } from '~/lib/editor/defaults';
import { createProject, openProject, saveVersion } from '~/lib/editor/library';
import { maintainVersions } from '~/lib/editor/maintenance';
import { compressData, readVersionData } from '~/lib/editor/versionData';
import { AppDb } from '~/lib/shared/db';

let db: AppDb;
beforeEach(() => {
  db = new AppDb();
  vi.useFakeTimers({ toFake: ['Date'] });
});
afterEach(async () => {
  vi.useRealTimers();
  await db.delete();
});

const at = (hour: number, minute = 0) =>
  vi.setSystemTime(new Date(2026, 0, 1, hour, minute));

/** Versions at 9:00, 9:10 and 11:00; the last is current. */
const project = async () => {
  at(9);
  const id = await createProject(db, 'A');
  let { version } = await openProject(db, id);
  for (const [hour, minute] of [
    [9, 10],
    [11, 0],
  ] as const) {
    at(hour, minute);
    version = await saveVersion(db, version, DefaultProject, {
      forceNew: true,
    });
  }
  return id;
};

const versions = (id: number) =>
  db.editor_projects_versions.where('projectId').equals(id).sortBy('id');

describe('version maintenance', () => {
  it('prunes, and compresses all but the current version', async () => {
    const id = await project();
    const other = await project();

    await maintainVersions(db, id);

    const [old, current, ...rest] = await versions(id);
    expect(rest).toEqual([]);
    expect(old!.data).toBeInstanceOf(Blob);
    expect(await readVersionData(old!.data)).toEqual(DefaultProject);
    expect(current!.data).toEqual(DefaultProject);
    expect(await versions(other)).toHaveLength(3);
  });

  it('leaves a finished project alone', async () => {
    const id = await project();
    await maintainVersions(db, id);
    const compress = vi.fn(compressData);
    await maintainVersions(db, id, compress);
    expect(compress).not.toHaveBeenCalled();
  });

  it('keeps what another tab wrote during compression', async () => {
    const id = await project();
    const newer = structuredClone(DefaultProject);
    newer.content.objects['@default']!.name = 'newer';

    await maintainVersions(db, id, async (data) => {
      const blob = await compressData(data);
      const [old] = await versions(id);
      await db.editor_projects_versions.update(old!.id, {
        data: newer,
        version: 2,
      });
      return blob;
    });

    const [old] = await versions(id);
    expect(old!.data).toEqual(newer);
  });

  it('handles versions saved before this change', async () => {
    const id = await project();
    const old: any = structuredClone(DefaultProject);
    delete old.formatVersion;
    await db.editor_projects_versions
      .where('projectId')
      .equals(id)
      .modify((v: any) => {
        delete v.updatedAt;
        delete v.version;
        v.data = old;
      });

    await maintainVersions(db, id);

    const kept = await versions(id);
    expect(kept).toHaveLength(2);
    expect(await readVersionData(kept[0]!.data)).toEqual(old);
  });

  it('does nothing for a project that is gone', async () => {
    await expect(maintainVersions(db, 999)).resolves.toBeUndefined();
  });
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `yarn vitest run app/lib/editor/maintenance.test.ts`
Expected: FAIL, `maintenance` cannot be resolved.

- [ ] **Step 3: Implement `maintainVersions`**

- Return if the project is missing.
- Prune in one `rw` transaction over both tables: read `currentVersionId`, collect `{ id, time }` with a cursor (`.each`), `bulkDelete` the result.
- Then compress one version at a time, from `primaryKeys()`. Never load them all at once (`toArray`): a backlog of large projects would not fit in memory. Skip the current version and `Blob` data.
- Call `compress` outside any transaction. Then, in a transaction, write only if the version still exists, is still not current, and its `version` counter equals the one read.

- [ ] **Step 4: Run it and see it pass**

Run: `yarn vitest run app/lib/editor/maintenance.test.ts`
Expected: 5 tests PASS.

- [ ] **Step 5: Commit** as `feat(editor): prune and compress a project's versions`

---

### Task 4: Running it in a worker

**Files:**
- Create: `app/workers/editor/maintenance.worker.ts`
- Create: `app/composables/editor/useVersionMaintenance.ts`
- Modify: `app/composables/editor/useEditorLibrary.ts` (`saveProject`)
- Modify: `docs/v2-features.md`, `docs/architecture.md`
- Test: `app/composables/editor/useVersionMaintenance.test.ts`

**Interfaces:**
- Consumes: `maintainVersions` (Task 3), `createDexie` from `~/lib/shared/db`.
- Produces: `requestVersionMaintenance(projectId: number): void`. The worker's message is `{ projectId: number }`.

- [ ] **Step 1: Write the failing test**

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

const load = () => import('~/composables/editor/useVersionMaintenance');

describe('version maintenance request', () => {
  it('sends each project to one worker', async () => {
    const post = vi.fn();
    const created = vi.fn();
    vi.stubGlobal(
      'Worker',
      class {
        postMessage = post;
        addEventListener() {}
        constructor() {
          created();
        }
      },
    );
    const { requestVersionMaintenance } = await load();
    requestVersionMaintenance(1);
    requestVersionMaintenance(2);
    expect(created).toHaveBeenCalledTimes(1);
    expect(post.mock.calls).toEqual([[{ projectId: 1 }], [{ projectId: 2 }]]);
  });

  it('does not throw when the worker cannot start', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal(
      'Worker',
      class {
        constructor() {
          throw new Error('blocked');
        }
      },
    );
    const { requestVersionMaintenance } = await load();
    expect(() => requestVersionMaintenance(1)).not.toThrow();
  });
});
```

- [ ] **Step 2: Run it and see it fail**

Run: `yarn vitest run app/composables/editor/useVersionMaintenance.test.ts`
Expected: FAIL, module cannot be resolved.

- [ ] **Step 3: Write the composable and the worker**

The composable creates the worker on first use and keeps it, with `new Worker(new URL('../../workers/editor/maintenance.worker.ts', import.meta.url), { type: 'module' })`. It catches and logs failures, and logs the worker's `error` event.

The worker opens one database with `createDexie()`, chains messages on a promise so that one project is processed at a time, and logs a failure without breaking the chain. It holds no other logic.

- [ ] **Step 4: Trigger it from `saveProject`**

After `saveVersion`, call `requestVersionMaintenance(projectId)` only when the returned version ID differs from the previous one. Do not await anything.

- [ ] **Step 5: Run all checks**

Run: `yarn test && yarn check && yarn lint && yarn build`
Expected: all pass, and the build output lists a `maintenance.worker` asset.

- [ ] **Step 6: Check in a browser**

Run `yarn preview` and open the editor under `/cyoa-editor/`. Import `docs/tmp/project-v17.json`, open it, edit and manually save four times. Expected, read from IndexedDB `cyoa-editor` → `editor_projects_versions`: every version but the current one has a `Blob` in `data`, far smaller than the JSON; no console errors; the editor stays responsive during the save. Reopen the project: it loads with the last edit. Note the compressed size for the report.

All these versions fall inside the last hour, so nothing is pruned. To see pruning, set `createdAt` and `updatedAt` of two non-current versions to the same hour of an earlier day, save manually once, and expect only the later one to remain.

- [ ] **Step 7: Update the docs**

In `docs/v2-features.md`: "Prune old data" becomes `[Partial]`, noting that old versions are pruned and compressed and that deleted projects are still kept; "Version history" keeps `[Partial]`. In `docs/architecture.md`, say under Data Persistence that versions other than the current one are gzipped and pruned, naming the rules.

- [ ] **Step 8: Commit** as `feat(editor): prune and compress versions in the background`
