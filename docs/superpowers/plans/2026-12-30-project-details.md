# Project Details Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Authors can edit a project's title, author, version, tags and description, and these travel with the exported file.

**Architecture:** The details live on the library record (`editor_projects`), outside the versioned project data. `lib` reads, writes, exports and imports them; one dialog, opened from the library and from the editor's drawer, edits them.

**Tech Stack:** Nuxt, Vue, Pinia, PrimeVue 4, Dexie, Zod, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-30-project-details-design.md`

## Global Constraints

- Fields: `name` (labelled "Title"), `author`, `version` (free text), `tags`, `description` (plain text, multi-line).
- No database version bump: the new fields are not indexed.
- `currentVersion` keeps its name in code; the library label reads "Revision: N".
- A blank title is refused; values are trimmed; empty and repeated tags are dropped.
- In `$project`, everything but `name` is optional and left out when empty. A wrong type is refused as "Invalid Schema". Unknown keys are ignored.
- Logic goes in `app/lib`; composables only wrap it. `lib/shared` imports from neither side.
- Work on branch `feat/project-details`. End commit messages with the attribution line your session gives.

## Review Focus

1. A tag typed but not confirmed with Enter, then Save: the tag is kept (Task 3, browser check).
2. A field that is cleared: gone from the record and from the next export (Tasks 1 and 2).
3. Details edited while the project is open: the next auto-save keeps them, and the drawer shows the new title (Tasks 2 and 3).
4. A description with line breaks or a very long word: round-trips unchanged, and does not stretch the library entry (Tasks 1 and 3).
5. Saving details of a project deleted meanwhile (another tab): an error, and the dialog stays open (Tasks 2 and 3).

---

### Task 1: Details in the record and the file

**Files:**
- Create: `app/lib/shared/projectDetails.ts`
- Modify: `app/lib/shared/tables/editor_projects.ts`, `app/lib/import/schema/v2-format.ts` (`V2FileSchema`), `app/lib/import/project.ts`, `app/lib/editor/library.ts`
- Test: `app/lib/import/project.test.ts`, `app/lib/editor/library.test.ts`

**Interfaces:**
- Produces, in `editor_projects.ts`: `type ProjectDetails = { name: string; author?: string; version?: string; description?: string; tags: string[] }`; `EditorProject extends ProjectDetails`.
- Produces, in `projectDetails.ts`: `cleanDetails(source: ProjectDetails): ProjectDetails`. Returns only those five keys, trimmed. Empty optional fields are absent (not set to `undefined`). Tags are trimmed, empties and exact repeats dropped, order kept. `name` may come back as `''`.
- Produces: `toProjectFile(data: Project, details: ProjectDetails): string` (replaces the `name` parameter).

- [ ] **Step 1: Write the failing tests**

In `project.test.ts`, change the existing `toProjectFile(data, 'My CYOA')` call to `toProjectFile(data, { name: 'My CYOA', tags: [] })` and add:

```ts
const details = {
  name: 'My CYOA',
  author: 'Ann',
  version: '1.2 beta',
  description: 'Line one\n\nLine two',
  tags: ['worm', 'fantasy'],
};

it('carries the project details', async () => {
  const { data } = await importProject(sample('words-test'));
  const file = toProjectFile(data, details);
  expect((await importProject(JSON.parse(file))).project).toMatchObject(details);
});

it('leaves empty details out of the file', async () => {
  const { data } = await importProject(sample('words-test'));
  const file = toProjectFile(data, { name: 'x', author: '  ', tags: [] });
  expect(JSON.parse(file).$project).toEqual({ name: 'x' });
});

it.each([
  { author: 1 },
  { version: 2 },
  { description: [] },
  { tags: null },
  { tags: 'worm' },
  { tags: [1] },
])('refuses a header with %o', async (bad) => {
  const { data } = await importProject(sample('words-test'));
  const file = JSON.parse(toProjectFile(data, details));
  Object.assign(file.$project, bad);
  await expect(importProject(file)).rejects.toThrow('Invalid Schema');
});
```

In `library.test.ts`:
- In `ignores bad values in a file header`, delete the `tags: null` line (a wrong type is now refused). The rest stays.
- Add:

```ts
it('keeps details through import, clone and export', async () => {
  const source = await createProject(db, 'A');
  const file = JSON.parse((await exportProject(db, source)).content);
  file.$project = {
    name: 'B',
    author: ' Ann ',
    version: '2',
    description: 'one\ntwo',
    tags: [' worm ', 'worm', ''],
  };
  const expected = {
    author: 'Ann',
    version: '2',
    description: 'one\ntwo',
    tags: ['worm'],
  };

  const { projectId } = await importProjectFile(db, JSON.stringify(file));
  const cloneId = await cloneProject(db, projectId);
  expect((await openProject(db, cloneId)).project).toMatchObject(expected);
  const exported = JSON.parse((await exportProject(db, cloneId)).content);
  expect(exported.$project).toEqual({ name: 'B (copy)', ...expected });
});
```

- [ ] **Step 2: Run `yarn test`** — expected: the new tests FAIL.

- [ ] **Step 3: Implement**
  - `V2FileSchema.$project`: add `author`, `version`, `description` as `z.string().optional()` and `tags` as `z.array(z.string()).optional()`.
  - `readV2File`: take the header from the parsed result (`file.data.$project`), which drops unknown keys, not from `inputData`.
  - `toProjectFile`: `$project` is `cleanDetails(details)`, without `tags` when empty.
  - `library.ts`: `newProject(details: ProjectDetails)`. `createProject` passes `{ name, tags: [] }`; `importProjectFile` passes `cleanDetails(project)` with `'Imported Project'` for a blank name; `cloneProject` passes `cleanDetails(source)` with `' (copy)'` added to the name; `exportProject` passes `project` to `toProjectFile`.

- [ ] **Step 4: Run `yarn test`** — expected: all PASS.

- [ ] **Step 5: Commit** — `feat(editor): carry project details in the library and in files`

---

### Task 2: Saving edited details

**Files:**
- Modify: `app/lib/editor/library.ts`, `app/composables/editor/useEditorLibrary.ts`
- Test: `app/lib/editor/library.test.ts`

**Interfaces:**
- Consumes: `ProjectDetails`, `cleanDetails`.
- Produces: `updateDetails(db: AppDb, projectId: number, details: ProjectDetails): Promise<EditorProject>`, returning the stored record.
- Produces: `useEditorLibrary().saveDetails(projectId: number, details: ProjectDetails): Promise<void>`; throws when it cannot.

- [ ] **Step 1: Write the failing tests** (import `updateDetails`)

```ts
it('saves cleaned details, clears emptied ones, and marks the change', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-01T10:00:00Z'));
  const id = await createProject(db, 'A');
  await updateDetails(db, id, { name: 'A', author: 'Ann', tags: ['x'] });

  vi.setSystemTime(new Date('2026-01-02T10:00:00Z'));
  const saved = await updateDetails(db, id, {
    name: ' B ',
    author: ' ',
    version: ' 1.0 ',
    tags: [],
  });

  expect(saved).toEqual(await db.editor_projects.get(id));
  expect(saved).toMatchObject({ name: 'B', version: '1.0', tags: [] });
  expect(saved).not.toHaveProperty('author');
  expect(saved.updatedAt).toEqual(new Date('2026-01-02T10:00:00Z'));
  expect(saved.currentVersion).toBe(1);
});

it('keeps details when the content is saved afterwards', async () => {
  const id = await createProject(db, 'A');
  const { version, data } = await openProject(db, id);
  await updateDetails(db, id, { name: 'B', author: 'Ann', tags: [] });
  await saveVersion(db, version, rename(data, 'edited'), { forceNew: true });
  expect((await openProject(db, id)).project).toMatchObject({
    name: 'B',
    author: 'Ann',
  });
});

it('refuses a blank title and a deleted project', async () => {
  const id = await createProject(db, 'A');
  await expect(updateDetails(db, id, { name: '  ', tags: [] })).rejects.toThrow(
    'A project needs a name.',
  );
  expect((await db.editor_projects.get(id))!.name).toBe('A');

  await deleteProject(db, id);
  await expect(updateDetails(db, id, { name: 'B', tags: [] })).rejects.toThrow(
    'This project no longer exists.',
  );
});
```

- [ ] **Step 2: Run `yarn test`** — expected: FAIL, `updateDetails` is not exported.

- [ ] **Step 3: Implement**
  - `updateDetails` runs inside `writing(...)`, uses `findProject`, and passes all five keys plus `updatedAt` to `update`. The optional keys must be passed even when `undefined`: that is how Dexie removes a property.
  - `saveDetails` calls it, and when `editorStore.project?.id === projectId`, assigns the result to `editorStore.project`.

- [ ] **Step 4: Run `yarn test`** — expected: all PASS.

- [ ] **Step 5: Commit** — `feat(editor): save edited project details`

---

### Task 3: Dialog, library and drawer

**Files:**
- Create: `app/components/editor/library/ProjectDetailsDialog.vue`, `app/composables/editor/useProjectDetailsDialog.ts`
- Modify: `app/components/editor/library/LibraryTable.vue`, `app/components/editor/menu/EditorMenuBar.vue`, `docs/formats/v2.md`, `docs/v2-features.md`

**Interfaces:**
- Consumes: `useEditorLibrary().saveDetails`, `EditorProject`, `ProjectDetails`.
- Produces: `useProjectDetailsDialog(): { openDetails(project: EditorProject): void }`.

- [ ] **Step 1: Write the dialog and its opener**
  - `openDetails` uses `useDialog().open` with `data: { project }`, `modal: true`, header `Project details`, width `40rem` (`95vw` on narrow screens). `editor.vue` already mounts `DynamicDialog`.
  - The dialog follows `CreateProjectDialog.vue` (`inject('dialogRef')`, a `<form>`, `IftaLabel`). It edits a copy of the details.
  - Fields in order: Title (`InputText`), Author (`InputText`), Version (`InputText`), Tags (`AutoComplete` with `multiple` and `:typeahead="false"`), Description (`Textarea`, 5 rows). Buttons: Cancel (`type="button"`), Save (disabled while the title is blank or a save is running).
  - `AutoComplete` adds a tag on Enter only. Add the pending text on `blur` too, and clear the input.
  - Save awaits `saveDetails`, then closes. On failure it shows an error toast ("Could not save the project details", with the error message) and stays open.

- [ ] **Step 2: Wire it in**
  - `LibraryTable.vue`: an `IconButton` before Download (icon `iconify solar--pen-bold-duotone`, `title="Project details"`). Change "Version:" to "Revision:". Under the title, when set: `by {author}` and `Version {version}`; the description with `line-clamp-2 break-words whitespace-pre-line`. Give the text column `min-w-0`.
  - `EditorMenuBar.vue`: a `MenuItem` "Project Details" (icon `iconify solar--document-text-line-duotone`) above Auto-Save. It closes the drawer, then calls `openDetails(editorStore.project!)`.

- [ ] **Step 3: Update the docs**
  - `v2.md`: describe `$project` as `name`, `author`, `version`, `description`, `tags`, all but `name` optional; not part of version history.
  - `v2-features.md`: "Tags" and "Project name" become `[Done]`; "Other metadata" becomes `[Done]` for Format and Editor, with its note rewritten; change "Last reviewed" only if the date differs.

- [ ] **Step 4: Run `yarn test`, `yarn lint` and `yarn check`** — expected: tests PASS, lint clean, no type errors in the files touched.

- [ ] **Step 5: Check in the browser** (`yarn dev`, `/editor`)
  - Edit from the library: the entry shows the new values and "Revision".
  - Type a tag and click Save without pressing Enter: the tag is there. Press Enter in the tag field: it adds a tag and the dialog stays open.
  - Cancel after typing: nothing changes.
  - Edit from the drawer in an open project: the drawer shows the new title; after a content edit, a save and Close Project, the details are still there.
  - A 500-character word in the description does not widen the entry.
  - Delete the project in a second tab while its dialog is open, then Save: an error toast, and the dialog stays open.

- [ ] **Step 6: Commit** — `feat(editor): edit project details from the library and the drawer`
