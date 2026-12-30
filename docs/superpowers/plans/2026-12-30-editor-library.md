# Editor Library and Saving Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make project management in the editor (create, import, clone, search, open, export, delete) work, and stop edits from being lost.

**Architecture:** Library actions and the save timing rules move into plain TypeScript in `app/lib/editor`, tested with Vitest. Composables and components only call them and show messages.

**Tech Stack:** Nuxt 4, Pinia, Dexie 4, PrimeVue 4, Vitest (node environment), `fake-indexeddb`.

**Spec:** `docs/superpowers/specs/2026-12-30-editor-library-design.md`

## Global Constraints

- Logic goes in `app/lib`; composables and stores only wrap it. `lib` never imports from `composables`. Editor code never imports viewer code.
- No database version change. `deletedAt` is not indexed.
- The only new dependency is `fake-indexeddb`, as a dev dependency.
- V1 and V2 import; V2 export only.
- Version rule: a save updates the current version if it is under 5 minutes old (`300` s); manual save always makes a new one.
- Out of scope: history, pruning, recovery, tag editing, renaming, a new storage layout.
- Commits end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.
- Before each commit: `yarn test`, `yarn lint` and `yarn check` pass. If `yarn check` or `yarn lint` already fails before Task 1, note it and add no new errors.

## Review Focus

1. Typing in a field and closing the tab within 300 ms: the browser still warns (Task 4, `pendingEdits`).
2. Saving data that holds Vue reactive proxies, which IndexedDB cannot store: the save succeeds (Task 1).
3. A save that keeps failing while the user types: one error message, not one every 5 seconds (Task 3).
4. A V2 file whose `$project` carries `id` or `deleted`: a new, visible project, nothing overwritten (Task 1).
5. A project name made of punctuation or non-Latin letters: export still gets a usable file name (Task 1).

---

### Task 1: Library functions

**Files:**
- Create: `app/lib/editor/library.ts`, `app/lib/editor/library.test.ts`
- Modify: `app/lib/shared/tables/editor_projects.ts`, `package.json`, `yarn.lock`

**Interfaces:**
- Consumes: `importProject`, `toProjectFile` (`~/lib/import/project`), `upgradeProject`, `ImportError`, `DefaultProject`, `AppDb`.
- Produces (all in `~/lib/editor/library`):

```ts
export class LibraryError extends Error {}
export const VERSION_WINDOW_SECS = 300;
export function createProject(db: AppDb, name: string): Promise<number>;
export function importProjectFile(db: AppDb, text: string): Promise<{ projectId: number; warnings: ImportWarning[] }>;
export function openProject(db: AppDb, projectId: number): Promise<{ project: EditorProject; version: EditorProjectVersion; data: Project }>;
export function saveVersion(db: AppDb, current: EditorProjectVersion, data: Project, options?: { forceNew?: boolean }): Promise<EditorProjectVersion>;
export function cloneProject(db: AppDb, projectId: number): Promise<number>;
export function deleteProject(db: AppDb, projectId: number): Promise<void>;
export function listProjects(db: AppDb): Promise<EditorProject[]>; // without deleted ones
export function matchProjects(projects: EditorProject[], search: string): EditorProject[];
export function exportProject(db: AppDb, projectId: number): Promise<{ fileName: string; content: string }>;
export function exportFileName(name: string): string;
```

- [ ] **Step 1: Add the test database**

Run `yarn add -D fake-indexeddb`, and add `deletedAt?: Date;` to `EditorProject`.

- [ ] **Step 2: Write the failing tests** in `library.test.ts`

```ts
import 'fake-indexeddb/auto';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reactive } from 'vue';

import { AppDb } from '~/lib/shared/db';
// plus the functions under test, ImportError and DefaultProject

let db: AppDb;
beforeEach(() => {
  db = new AppDb();
});
afterEach(async () => {
  vi.useRealTimers();
  await db.delete();
});

const rename = (data: Project, name: string): Project => {
  const next = structuredClone(data);
  next.content.objects['@default']!.name = name;
  return next;
};
```

Tests, each with these assertions:

```ts
it('creates a project that opens with the default content', async () => {
  const id = await createProject(db, '  Worm  ');
  const { project, data } = await openProject(db, id);
  expect(project.name).toBe('Worm');
  expect(data).toEqual(DefaultProject);
});

it('rejects a blank name', async () => {
  await expect(createProject(db, '   ')).rejects.toThrow(LibraryError);
  expect(await db.editor_projects.count()).toBe(0);
});

it('leaves nothing behind when a file cannot be read', async () => {
  for (const text of ['not json', '{"hello":1}']) {
    await expect(importProjectFile(db, text)).rejects.toThrow(ImportError);
  }
  expect(await db.editor_projects.count()).toBe(0);
  expect(await db.editor_projects_versions.count()).toBe(0);
});

it('takes only the name from a file header', async () => {
  const first = await createProject(db, 'Kept');
  const file = JSON.parse((await exportProject(db, first)).content);
  file.$project = { name: 'Other', id: first, deleted: true };
  const { projectId } = await importProjectFile(db, JSON.stringify(file));
  expect(projectId).not.toBe(first);
  expect((await listProjects(db)).map((p) => p.name)).toEqual(['Kept', 'Other']);
});

it('imports a V1 sample', async () => {
  const text = readFileSync('docs/samples/layout-test.json', 'utf8');
  const { projectId } = await importProjectFile(db, text);
  expect((await openProject(db, projectId)).data.formatVersion).toBe(2);
});

it('updates a recent version, and makes a new one when old or forced', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-01T10:00:00Z'));
  const id = await createProject(db, 'A');
  const { version, data } = await openProject(db, id);

  vi.setSystemTime(new Date('2026-01-01T10:04:00Z'));
  const same = await saveVersion(db, version, rename(data, 'one'));
  expect(same.id).toBe(version.id);

  vi.setSystemTime(new Date('2026-01-01T10:06:00Z'));
  const next = await saveVersion(db, same, rename(data, 'two'));
  expect(next.id).not.toBe(same.id);

  const forced = await saveVersion(db, next, rename(data, 'three'), { forceNew: true });
  expect(forced.id).not.toBe(next.id);

  const opened = await openProject(db, id);
  expect(opened.data.content.objects['@default']!.name).toBe('three');
  expect(opened.project.updatedAt).toEqual(new Date('2026-01-01T10:06:00Z'));
});

it('fails to save over a version that is gone', async () => {
  const id = await createProject(db, 'A');
  const { version, data } = await openProject(db, id);
  await db.editor_projects_versions.delete(version.id);
  await expect(saveVersion(db, version, data)).rejects.toThrow(LibraryError);
});

it('saves data that holds reactive proxies', async () => {
  const id = await createProject(db, 'A');
  const { version, data } = await openProject(db, id);
  const proxied = { ...data, content: reactive(structuredClone(data.content)) };
  await expect(saveVersion(db, version, proxied)).resolves.toBeDefined();
});

it('clones the saved state and tags, not the history', async () => {
  const id = await createProject(db, 'A');
  await db.editor_projects.update(id, { tags: ['worm'] });
  const { version, data } = await openProject(db, id);
  await saveVersion(db, version, rename(data, 'edited'), { forceNew: true });

  const copy = await openProject(db, await cloneProject(db, id));
  expect(copy.project.name).toBe('A (copy)');
  expect(copy.project.tags).toEqual(['worm']);
  expect(copy.data.content.objects['@default']!.name).toBe('edited');
  expect(await db.editor_projects_versions.where('projectId').equals(copy.project.id).count()).toBe(1);
});

it('hides a deleted project, keeps its data and will not open it', async () => {
  const id = await createProject(db, 'A');
  await deleteProject(db, id);
  expect(await listProjects(db)).toEqual([]);
  expect((await db.editor_projects.get(id))!.deletedAt).toBeInstanceOf(Date);
  expect(await db.editor_projects_versions.count()).toBe(1);
  await expect(openProject(db, id)).rejects.toThrow(LibraryError);
  await expect(openProject(db, 999)).rejects.toThrow(LibraryError);
});

it('matches names ignoring case', () => {
  const projects = [{ name: 'Worm V17' }, { name: 'Other' }] as EditorProject[];
  expect(matchProjects(projects, 'worm').map((p) => p.name)).toEqual(['Worm V17']);
  expect(matchProjects(projects, '')).toHaveLength(2);
});

it('exports a file that imports again, upgraded from an old shape', async () => {
  const id = await createProject(db, 'A');
  const { version } = await openProject(db, id);
  const old: any = structuredClone(DefaultProject);
  delete old.formatVersion;
  await db.editor_projects_versions.update(version.id, { data: old });

  const file = await exportProject(db, id);
  expect(JSON.parse(file.content).formatVersion).toBe(2);
  await expect(importProjectFile(db, file.content)).resolves.toBeDefined();
});

it.each([
  ["Lt Ouroumov's Worm CYOA V17", 'Lt-Ouroumovs-Worm-CYOA-V17.json'],
  ['Приключение 2', 'Приключение-2.json'],
  ['../??', 'project.json'],
])('names the export of %s', (name, fileName) => {
  expect(exportFileName(name)).toBe(fileName);
});
```

- [ ] **Step 3: Run the tests to see them fail**

Run: `yarn vitest run app/lib/editor/library.test.ts`. Expected: FAIL, cannot resolve `~/lib/editor/library`.

- [ ] **Step 4: Implement `library.ts`**

- Writes that touch both tables run in one `db.transaction('rw', ...)`. Parse and convert before opening it.
- `importProjectFile`: a JSON parse error becomes `ImportError('Not a JSON file')`. From the import result's `project`, pick `name`, `tags`, `createdAt`, `updatedAt` and `currentVersion` only.
- `saveVersion` stores `clone(data)` (Ramda), sets `updatedAt` on version and project, and increments `currentVersion` for a new version. An update that matches no record throws `LibraryError` (Dexie returns 0 instead of failing). The age is measured from the version's `createdAt`.
- `openProject`: `LibraryError` for a missing or deleted project, or a missing version. A project without `currentVersionId` gets a default version, as today. Returns `upgradeProject(version.data)`.
- `exportFileName`: drop every character that is not `\p{L}`, `\p{N}`, space, `-` or `_`; trim; runs of spaces become `-`; empty becomes `project`; add `.json`.

- [ ] **Step 5: Run the tests**

Run: `yarn test`. Expected: all pass.

- [ ] **Step 6: Commit** `feat(editor): library actions as tested functions`

---

### Task 2: Library screen

**Files:**
- Modify: `app/composables/editor/useEditorLibrary.ts`, `app/components/editor/ProjectLibrary.vue`, `app/components/editor/library/{LibraryTable,ProjectUpload,CreateProjectDialog}.vue`

**Interfaces:**
- Consumes: Task 1.
- Produces: `useEditorLibrary()` returns `createEmptyProject(name)`, `importFile(text): Promise<ImportWarning[]>`, `loadProject(id, restoreNavigation?)`, `unloadProject()`, `saveProject({ manual }: { manual: boolean }): Promise<void>` (throws on failure, shows nothing), `initializeFromHash()`.

- [ ] **Step 1: Rewrite `useEditorLibrary` over `library.ts`**

`loadProject` shows the toast "Could not open the project" with the message of a `LibraryError` or `ImportError`. `initializeFromHash` just calls `loadProject` when the hash has a project ID. `saveProject` calls `saveVersion(..., { forceNew: manual })` inside `withLoadingState` and stores the returned version in `editorStore.version`. Keep the old `saveProject` call sites compiling: the menu passes `{ manual: true }`, auto-save `{ manual: false }`.

- [ ] **Step 2: Fix the components**

- `ProjectLibrary`: `onClose` does nothing unless `opt?.data?.name` is non-blank.
- `CreateProjectDialog`: a `<form>` whose submit creates; the button is disabled while the trimmed name is empty.
- `ProjectUpload`: pass the file text to `importFile`; call the `FileUpload` ref's `clear()` in a `finally`, so the same file can be picked again.
- `LibraryTable`:
  - `useLiveQuery(() => listProjects(dexie))`, then `computed(() => matchProjects(projects.value ?? [], search.value))`.
  - "Last Modified" is `format(item.updatedAt, 'yyyy-MM-dd HH:mm')` from `date-fns`.
  - One `Tag` per `item.tags`; remove the `Worm` tag.
  - Download uses `exportProject` and `downloadBlob`; an error shows a toast.
  - Clone uses `cloneProject`.
  - Delete asks with `useConfirm().require({ group: 'modal', header: 'Delete project', message: 'Delete "<name>"?', ... })`, styled like `CardMenu.vue`'s, then calls `deleteProject`.

- [ ] **Step 3: Verify in the browser**

Run `yarn dev`, open `/editor`. Expected: create; cancel the create dialog with no error; import `docs/samples/layout-test.json` twice in a row (two projects); search filters while typing; clone opens with content; download re-imports; delete asks, then hides.

- [ ] **Step 4: Commit** `fix(editor): make every library action work`

---

### Task 3: Save scheduler

**Files:**
- Create: `app/lib/editor/autoSave.ts`, `app/lib/editor/autoSave.test.ts`
- Modify: `app/composables/editor/useEditorStore.ts` (import `AutoSaveInterval` from the new file, and re-export the type)

**Interfaces:**
- Produces:

```ts
export type AutoSaveInterval = 'off' | 'auto' | number;
export const AUTO_SAVE_DELAY = 5000;
export type SaveState = { isDirty: boolean; isSaving: boolean; hasFailed: boolean };

export function createSaveScheduler(options: {
  changeVersion: () => number;
  save: (request: { manual: boolean }) => Promise<void>;
  onError: (error: unknown) => void;
  onState: (state: SaveState) => void;
}): {
  changed(): void;                              // the change version moved
  setInterval(interval: AutoSaveInterval): void; // starts as 'auto'
  save(): Promise<boolean>;                      // manual; false if it failed
  flush(): Promise<boolean>;                     // save until clean; false if it failed
  reset(): void;                                 // what is loaded counts as saved
  isDirty(): boolean;
};
```

Rules the tests pin:
- `auto`: a change schedules a save for `AUTO_SAVE_DELAY` after the last attempt or reset, at once if that has passed. Further changes do not push it back.
- A number: every interval, save if dirty. `off`: no timers.
- The version counted as saved is read before `save` is called.
- One save runs at a time. Requests made meanwhile become one following save, manual if any was.
- `onError` is called when saving starts to fail, and for every failed `save()` or `flush()`; not for repeated failed auto-saves.
- Timers use the global `setTimeout` and `setInterval`, not `window`.

- [ ] **Step 1: Write the failing tests**

```ts
function setup() {
  let version = 0;
  const calls: { manual: boolean }[] = [];
  const pending: { resolve(): void; reject(e: Error): void }[] = [];
  const onError = vi.fn();
  const scheduler = createSaveScheduler({
    changeVersion: () => version,
    save: (request) => {
      calls.push(request);
      return new Promise<void>((resolve, reject) => pending.push({ resolve, reject }));
    },
    onError,
    onState: () => {},
  });
  const edit = () => {
    version++;
    scheduler.changed();
  };
  const finish = async (error?: Error) => {
    const next = pending.shift()!;
    if (error) next.reject(error);
    else next.resolve();
    await vi.advanceTimersByTimeAsync(0);
  };
  return { scheduler, calls, onError, edit, finish };
}
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());
```

| Test | Steps | Assertions |
|---|---|---|
| saves 5 s after a change | `edit`, advance 4999, then 1 | 0 calls, then 1 call with `manual: false` |
| keeps the delay while typing | `edit` every 1000 ms five times | 1 call at 5000 ms |
| an edit during a save stays unsaved | `edit`, advance 5000, `edit`, `finish()` | `isDirty()` true; after 5000 more, 2 calls; after `finish()`, false |
| one save at a time | `edit`, advance 5000, call `save()` twice | 1 call; after `finish()`, 2 calls, the second `manual: true` |
| recovers from a failure | `edit`, advance 5000, `finish(err)`, `edit`, advance 5000 | 2 calls, `isDirty()` true |
| reports a failing streak once | three times: `edit`, advance 5000, `finish(err)` | `onError` called once |
| reports every failed request | after a failed auto-save, `save()` then `finish(err)` | resolves `false`, `onError` called twice |
| flush saves what is unsaved | `edit`, `flush()`, `finish()` | resolves `true`, 1 call |
| flush with nothing to save | `flush()` | resolves `true`, 0 calls |
| flush reports failure | `edit`, `flush()`, `finish(err)` | resolves `false`, `isDirty()` true |
| interval | `setInterval(60000)`, `edit`, advance 59999, then 1 | 0 calls, then 1 |
| disabled | `setInterval('off')`, `edit`, advance 600000 | 0 calls |
| reset | `edit`, `reset()`, advance 600000 | 0 calls, `isDirty()` false |

- [ ] **Step 2: Run to see them fail** — `yarn vitest run app/lib/editor/autoSave.test.ts`
- [ ] **Step 3: Implement `createSaveScheduler`**
- [ ] **Step 4: Run** `yarn test`. Expected: all pass.
- [ ] **Step 5: Commit** `feat(editor): save scheduler`

---

### Task 4: Auto-save, closing and leaving

**Files:**
- Create: `app/lib/editor/pendingEdits.ts`, `app/lib/editor/pendingEdits.test.ts`
- Modify: `app/composables/editor/useEditorAutoSave.ts`, `app/composables/editor/draft/useDraft.ts`, `app/components/editor/menu/{EditorMenuBar,AutoSaveStatus}.vue`, `app/pages/editor.vue`

**Interfaces:**
- Consumes: `createSaveScheduler` (Task 3), `saveProject`/`unloadProject` (Task 2).
- Produces: `createPendingEdits(): { add(flush: () => void): () => void; flush(): void }` (`add` returns a function that removes the entry). `useDraft.ts` exports `const pendingEdits = createPendingEdits()`. The store `useEditorAutoSave` exposes `isDirty`, `isSaving`, `hasFailed`, `menuOptions`, `saveNow(): Promise<boolean>`, `closeProject(): Promise<boolean>`, `hasUnsavedChanges(): boolean`.

- [ ] **Step 1: Write the failing test**

```ts
it('flushes what is registered, and not what was removed', () => {
  const edits = createPendingEdits();
  const kept = vi.fn();
  const removed = vi.fn();
  edits.add(kept);
  edits.add(removed)();
  edits.flush();
  expect(kept).toHaveBeenCalledTimes(1);
  expect(removed).not.toHaveBeenCalled();
});
```

- [ ] **Step 2: Implement `pendingEdits.ts`, and register in `useDraft`**

`useDraft` adds `debouncedFlush.flush` on setup; `onUnmounted` flushes, then removes it.

- [ ] **Step 3: Rewrite the store over the scheduler**

- `save` calls `library.saveProject`. `onError` shows the toast "Could not save the project" with the error message. `onState` writes the three refs.
- Watch `changeVersion` → `changed()`; the editor store's interval (immediate) → `setInterval`; `editorStore.project?.id` (`flush: 'sync'`) → `reset()`.
- `saveNow`: `pendingEdits.flush()`, `scheduler.save()`, and on success the "Project saved" toast.
- `closeProject`: returns `true` if no project is open. Otherwise `pendingEdits.flush()`, then `scheduler.flush()`, and only on `true` `library.unloadProject()`. A second call while one runs returns the same promise.
- `hasUnsavedChanges`: `pendingEdits.flush()`, then `editorStore.project !== null && scheduler.isDirty()`.
- Delete the `lastSaveTime`, `lastSaveVersion` and `__` private refs.

- [ ] **Step 4: Wire the UI**

- `EditorMenuBar`: Save → `saveNow()`, Close → `closeProject()`.
- `AutoSaveStatus`: red `solar--close-circle-line-duotone` when `hasFailed`, else yellow when `isDirty`, else green.
- `editor.vue`: add a `beforeunload` listener on mount and remove it on unmount; `preventDefault()` when `hasUnsavedChanges()`. Add `onBeforeRouteLeave(() => autoSave.closeProject())`.

- [ ] **Step 5: Verify in the browser**

Expected: edit and Close within 1 s, reopen, the edit is there; the same with auto-save disabled; reload right after typing warns; browser Back to `/` saves. To force a failure, delete the open project's record from `editor_projects_versions` in dev tools, then edit: the status turns red, one toast appears, and Close keeps the project open.

- [ ] **Step 6: Run** `yarn test && yarn lint && yarn check`
- [ ] **Step 7: Commit** `fix(editor): keep auto-save running and save on close`

---

### Task 5: Mark reorders and width changes

**Files:**
- Modify: `app/lib/editor/tree.ts`, `app/lib/editor/tree.test.ts`, `app/composables/editor/useProjectMoveUtils.ts`, `app/components/editor/screens/content/choice/ChoiceLayout.vue`

**Interfaces:**
- Produces: `setChildWidth(siblings: ChildObject[], childId: string, width: number | undefined): ChildObject[]` in `tree.ts`; `useProjectMoveUtils()` also returns `setWidth(childId: string, width: number | undefined): void`.

- [ ] **Step 1: Write the failing test**

```ts
it('sets and clears the width of one child without touching the others', () => {
  const before = kids();
  const wide = setChildWidth(before, 'a', 30);
  expect(wide).toEqual([{ id: 'a', layout: { width: 30 } }, { id: 'b' }]);
  expect(before).toEqual(kids());
  expect(setChildWidth(wide, 'a', undefined)).toEqual([{ id: 'a', layout: {} }, { id: 'b' }]);
});
```

- [ ] **Step 2: Run to see it fail** — `yarn vitest run app/lib/editor/tree.test.ts`
- [ ] **Step 3: Implement**

`setWidth` replaces the parent's children list and calls `markDirty()`. `reorder` calls `markDirty()` when it changes the list. `ChoiceLayout.saveLayout` calls `setWidth` and no longer assigns to `item.value.layout`.

- [ ] **Step 4: Look for other unmarked writes**

Run: `grep -rnE "children\.set|\.layout = |objects\.(set|delete)" app/components app/composables`. Expected: each hit is followed by `markDirty()` or is a draft's setter.

- [ ] **Step 5: Run** `yarn test`. Expected: all pass.
- [ ] **Step 6: Commit** `fix(editor): save reordering and child widths`

---

### Task 6: Tracker and end-to-end check

**Files:**
- Modify: `docs/v2-features.md`

- [ ] **Step 1: Run the whole flow in the browser with the large project**

Import `docs/tmp/project-v17.json`, open it, edit, close, reopen, clone, search, download, re-import the download, delete. Expected: every step works and no console error. Note how long open and save take, and report it.

- [ ] **Step 2: Update `docs/v2-features.md`**

- Library: create `[Done]` without the dialog note; delete `[Partial]`, note "Soft delete; no way to restore yet"; clone `[Done]`; last modified `[Done]`; tags `[Partial]`, "Shown; cannot be edited"; search stays `[Done]`.
- Saving: auto-save `[Done]`.
- Add rows: "Recover deleted projects" `[Missing]`; "Prune old data" `[Missing]`, note "Includes hard deletion 30 days after a project is deleted; projects without `deletedAt` count from when pruning first sees them".
- Object actions: in the reorder row, drop "See the auto-save bug"; same for "Width of a single choice" under Layout.

Only mark what was seen working in Step 1 or the earlier browser checks.

- [ ] **Step 3: Commit** `docs: update the tracker for the library and saving`
