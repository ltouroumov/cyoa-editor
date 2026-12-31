# Project Recovery Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Authors can see deleted projects in the library, export them and restore them.

**Architecture:** Deletion already only marks a record (`deleted`, `deletedAt`). `lib/editor/library.ts` learns to list marked records, export them and remove the mark; `LibraryTable.vue` gets the menu and the deleted entries.

**Tech Stack:** Nuxt, Vue, PrimeVue 4, Dexie, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-31-project-recovery-design.md`

## Global Constraints

- No database version change.
- Menu entry text: "Show deleted projects". Off again each time the library is opened.
- A deleted entry has Export and Restore only, and its title is not clickable. No Export when `currentVersionId` is unset.
- Restore leaves `updatedAt`, versions and details unchanged.
- Open, clone, save and edit details stay refused for deleted projects.
- Logic goes in `app/lib`. Work on branch `feat/project-recovery`; end commit messages with the attribution line your session gives.

## Review Focus

1. A project deleted before `deletedAt` existed: labelled "Deleted" with no date, and restorable (Task 1).
2. A deleted project whose stored data cannot be read: Export says why; Restore still works (Task 1).
3. Restore of a project already restored in another tab: no error, nothing changes (Task 1).
4. Searching with deleted projects shown, then turning the entry off: deleted entries vanish and the search stays (Tasks 1 and 2).
5. A deleted project with a very long title and tags: the entry does not widen and both buttons stay usable (Task 2).

---

### Task 1: List, export and restore deleted projects

**Files:**
- Modify: `app/lib/editor/library.ts`
- Test: `app/lib/editor/library.test.ts`

**Interfaces:**
- Produces: `listProjects(db: AppDb, options?: { includeDeleted?: boolean }): Promise<EditorProject[]>`
- Produces: `matchProjects(projects: EditorProject[], search: string, showDeleted?: boolean): EditorProject[]`; `showDeleted` defaults to `false`, which drops deleted records.
- Produces: `restoreProject(db: AppDb, projectId: number): Promise<void>`
- Changes: `exportProject` (same signature) also exports a deleted project, and no longer writes to the database.

- [ ] **Step 1: Write the failing tests** (import `restoreProject`)

```ts
const deleted = async (name = 'A') => {
  const id = await createProject(db, name);
  await deleteProject(db, id);
  return id;
};

it('lists deleted projects only when asked', async () => {
  await deleted('Gone');
  await createProject(db, 'Kept');
  expect((await listProjects(db)).map((p) => p.name)).toEqual(['Kept']);

  const all = await listProjects(db, { includeDeleted: true });
  expect(all.map((p) => p.name)).toEqual(['Gone', 'Kept']);
  expect(matchProjects(all, '').map((p) => p.name)).toEqual(['Kept']);
  expect(matchProjects(all, 'go', true).map((p) => p.name)).toEqual(['Gone']);
});

it('restores a project as it was, also without a deletion date', async () => {
  const id = await createProject(db, 'A');
  await updateDetails(db, id, { name: 'A', author: 'Ann', tags: ['x'] });
  const before = await db.editor_projects.get(id);
  await db.editor_projects.update(id, { deleted: true });

  await restoreProject(db, id);
  await restoreProject(db, id);

  expect(await db.editor_projects.get(id)).toEqual(before);
  await expect(openProject(db, id)).resolves.toBeDefined();
  await expect(restoreProject(db, 999)).rejects.toThrow(LibraryError);
});

it('exports a deleted project and leaves it deleted', async () => {
  const id = await createProject(db, 'A');
  const { version, data } = await openProject(db, id);
  await saveVersion(db, version, rename(data, 'last'), { forceNew: true });
  await deleteProject(db, id);

  const file = JSON.parse((await exportProject(db, id)).content);
  expect(file.content.objects['@default'].name).toBe('last');
  expect(file.$project).toEqual({ name: 'A' });
  expect((await db.editor_projects.get(id))!.deleted).toBe(true);
});

it('restores a project whose data cannot be exported', async () => {
  const id = await deleted();
  await db.editor_projects_versions.clear();
  await expect(exportProject(db, id)).rejects.toThrow(LibraryError);
  await restoreProject(db, id);
  expect(await listProjects(db)).toHaveLength(1);
});
```

- [ ] **Step 2: Run `yarn test`** — expected: the four new tests FAIL.

- [ ] **Step 3: Implement**
  - `exportProject` reads the record directly (a `LibraryError` when it is missing), then the version with `findVersion`, or `DefaultProject` when `currentVersionId` is unset, then `readData`. It does not call `openProject`.
  - `restoreProject` runs inside `writing(...)`. It checks that the record exists with `get` (not the result of `update`, which can be 0 when nothing changes), then sets `deleted` and `deletedAt` to `undefined`, which removes them.

- [ ] **Step 4: Run `yarn test`** — expected: all PASS.

- [ ] **Step 5: Commit** — `feat(editor): list, export and restore deleted projects`

---

### Task 2: Library screen

**Files:**
- Modify: `app/components/editor/library/LibraryTable.vue`, `docs/v2-features.md`

**Interfaces:**
- Consumes: everything Task 1 produces.

- [ ] **Step 1: Menu**
  - A `showDeleted` ref, `false` at setup (the component is remounted each time the library opens).
  - The live query calls `listProjects(dexie, { includeDeleted: true })`; `visible` passes `showDeleted` to `matchProjects`.
  - Right of the search `InputGroup`, a button (icon `iconify solar--filter-line-duotone`, `title="Filter"`) opening a popup `Menu` with "Show deleted projects", which has a check icon while on. The button is `outlined` with `severity="secondary"` while off and filled while on.

- [ ] **Step 2: Deleted entries** (`item.deleted`)
  - The thumbnail and text are at `opacity-60`; the title has no click handler and no hover styles.
  - A `Tag` with `severity="secondary"` next to the title: "Deleted yyyy-MM-dd" from `deletedAt`, or "Deleted" without it.
  - Buttons: Export (the existing download button, `title="Export"`) and Restore (`Button`, label "Restore", icon `iconify solar--restart-bold`). No others.
  - Restore calls `restoreProject` through `attempt('Could not restore the project', ...)`.

- [ ] **Step 3: Docs** — in `v2-features.md`: "Delete a project" becomes `[Done]` with the note "Soft delete"; "Recover deleted projects" becomes `[Done]` with "Restore or export from the library"; set "Last reviewed" to 2026-12-31.

- [ ] **Step 4: Run `yarn test`, `yarn lint`, `yarn check`** — expected: tests PASS, no new lint findings, no type errors.

- [ ] **Step 5: Check in the browser** (`yarn dev`, `/editor`)
  - Delete a project: it vanishes. Turn the entry on: it returns, dimmed, dated, with two buttons; clicking its title does nothing.
  - Export downloads a file; the entry stays deleted. Restore makes it a normal entry with the same "Last Modified".
  - Search, then turn the entry off: deleted entries vanish, the search text stays.
  - Open a project and close it: the entry is off.
  - A 500-character title and tag on a deleted project do not widen the page.

- [ ] **Step 6: Commit** — `feat(editor): restore deleted projects from the library`
