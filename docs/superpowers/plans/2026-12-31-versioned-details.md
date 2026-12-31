# Versioned Details, Numbered Exports and Import Into a Project: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Version project details, number and timestamp exported files, and let an author import a file into an existing project.

**Architecture:** Each history entry (`editor_projects_versions`) gains `details`, `revision`, `savedAt` and `sealed` beside `data`; the library entry gains a `uuid` and keeps a copy of the current details and revision (`currentVersion`). The project data format does not change. File import into a project lives in a new `lib/editor/fileImport.ts`.

**Tech Stack:** Nuxt 4, Vue 3, Pinia, Dexie 4, Zod 4, PrimeVue 4, Vitest with `fake-indexeddb`.

**Spec:** `docs/superpowers/specs/2026-12-31-versioned-details-design.md`

## Global Constraints

- Logic goes in `app/lib`; composables and stores only wrap it. Editor code never imports viewer code.
- No change to the V2 project data format. `$project` gains only `id`, `revision`, `savedAt`, all optional.
- A revision is the previous value + 1. `EditorProjectVersion.version` is a write counter, not the revision.
- Export file name: `My-CYOA_r13_2026-12-31_1432.json`, time in local time.
- No two library projects share a UUID. Only a confirmed mismatched import changes one.
- History order and pruning keep using the write time (`updatedAt ?? createdAt`).
- Run tests from the repository root: `yarn test <file>`. Before each commit: `yarn lint && yarn check`.
- Work on a branch `feat/versioned-details`, not `master`.

## Review Focus

- A V1 or header-less file imported into a project must not blank its author, tags or title: keep the current details (Task 4).
- Auto-save just after an import must not rewrite the revision that matches the file: imported entries are sealed (Task 4).
- Importing the same file twice asks before adding a second identical revision (Task 4).
- A header with a malformed `id`, `savedAt` or `revision` is refused as invalid (Task 3).
- Unsaved editor changes must be saved **before** the import comparison, or the numbers shown are wrong (Task 6, browser check).

---

### Task 1: UUIDs, new fields and the database upgrade

**Files:**
- Modify: `app/lib/shared/tables/editor_projects.ts`, `app/lib/shared/db.ts`, `app/lib/editor/library.ts` (`newProject`), `app/lib/import/project.ts` (`newProject`)
- Create: `app/lib/shared/db.test.ts`

**Interfaces — Produces:**
```ts
export interface EditorProject extends ProjectDetails { uuid: string; /* rest unchanged; currentVersion is the current revision */ }
export interface EditorProjectVersion {
  /* existing fields, plus: */
  details?: ProjectDetails;
  revision?: number;
  savedAt?: Date;      // when the content was saved
  sealed?: boolean;    // a file holds this revision: never update in place
}
```

- [ ] **Step 1: Write the failing test.** In `db.test.ts`, build a `new Dexie('cyoa-editor')` with `version(3).stores({ viewer_builds: '++id, name', viewer_projects_cache: '++id, title', editor_projects: '++id, name', editor_projects_versions: '++id, projectId' })`. Add project A (`author: 'Ann'`, `currentVersion: 4`, `currentVersionId` = its second entry) and a deleted project B with no versions. Close it, open `new AppDb()`, then:

```ts
it('gives every project a uuid and stamps the current entry', async () => {
  expect(a.uuid).toMatch(/^[0-9a-f-]{36}$/);
  expect(b.uuid).not.toBe(a.uuid);
  expect(current).toMatchObject({ revision: 4, details: { name: 'A', author: 'Ann', tags: [] } });
  expect(current.savedAt).toEqual(current.updatedAt ?? current.createdAt);
  expect(older).not.toHaveProperty('revision');
  expect(older).not.toHaveProperty('details');
});
```

- [ ] **Step 2:** `yarn test app/lib/shared/db.test.ts` — expect FAIL (no `uuid`).
- [ ] **Step 3:** Add the fields. Add `this.version(4).stores({ editor_projects: '++id, name, &uuid' }).upgrade(...)` that sets `uuid = crypto.randomUUID()` on every project and stamps each current entry with `details: cleanDetails(project)`, `revision: project.currentVersion`, `savedAt: updatedAt ?? createdAt`. Both `newProject` helpers set `uuid: crypto.randomUUID()`. Add `uuid` to the hand-built project in `library.test.ts` ("opens for reading without writing anything").
- [ ] **Step 4:** `yarn test` — all PASS.
- [ ] **Step 5:** Commit `feat(editor): give projects a uuid and entries details and revision`.

---

### Task 2: Every write carries details and revision

**Files:**
- Modify: `app/lib/editor/library.ts`, `app/lib/editor/library.test.ts`

**Interfaces — Produces** (all exported from `library.ts`, used by Task 4):
```ts
type NewVersion = Omit<EditorProjectVersion, 'id' | 'createdAt' | 'updatedAt' | 'version'>;
addVersion(db: AppDb, entry: NewVersion): Promise<EditorProjectVersion>   // copies `data` unless it is a Blob
addProject(db, project: NewProject, entry: Omit<NewVersion, 'projectId'>): Promise<number>
writing, findProject, checkCurrent                                        // as they are, now exported
updateDetails(db, projectId, details, current?: EditorProjectVersion):
  Promise<{ project: EditorProject; version?: EditorProjectVersion }>     // version undefined: nothing changed
VersionEntry.revision?: number
```

Rules:
- `createProject` and `cloneProject`: revision 1, details of the new project, `savedAt` now. `openProject`'s first version: `currentVersion` and the project's details.
- `saveVersion`: a new entry when forced, older than the window, **or the stored entry is `sealed`** (read inside the transaction, after `checkCurrent`). New entry: revision `currentVersion + 1`. In place: same revision and details, `savedAt` now.
- `restoreVersion`: revision `currentVersion + 1`; details are `source.details ?? cleanDetails(project)`, written to the library entry too, passing every key so that emptied ones are removed.
- `updateDetails`: compare cleaned old and new (`equals` from ramda); unchanged writes nothing. Otherwise add an entry copying the stored current entry's `data` and `counts` as they are (no parsing), with the new details and revision + 1. `current`, when given, goes through `checkCurrent`.

- [ ] **Step 1: Write the failing tests.**

```ts
it('numbers each new entry and snapshots the details', async () => {
  // create 'A'; forced save; updateDetails({ name: 'B', tags: [] })
  expect(entries.map((e) => [e.revision, e.details!.name])).toEqual([[1, 'A'], [2, 'A'], [3, 'B']]);
});
it('keeps the revision when auto-save updates in place', ...)      // revision 1, savedAt moved on
it('starts a new revision after the entry is sealed', ...)         // set sealed: true with db update; saveVersion → new id, revision 2
it('restores the details with the data', ...)                      // library name back to 'A', author removed, currentVersion 4
it('keeps current details when restoring an entry without any', ...)
it('writes nothing when the details did not change', ...)          // version undefined, count unchanged
it('starts a clone at revision 1 with its own uuid', ...)
```
Also update the existing tests that now differ: `saves cleaned details…` expects `currentVersion` 3; `keeps details when the content is saved afterwards` saves from the version returned by `updateDetails`.

- [ ] **Step 2:** `yarn test app/lib/editor/library.test.ts` — new tests FAIL.
- [ ] **Step 3:** Implement. `listVersions` returns `revision`. `useEditorLibrary.saveDetails` takes `.project` from the new return value so it still type-checks (rewired in Task 5).
- [ ] **Step 4:** `yarn test` — PASS.
- [ ] **Step 5:** Commit `feat(editor): version project details`.

---

### Task 3: Export and file header

**Files:**
- Modify: `app/lib/import/project.ts`, `app/lib/import/schema/v2-format.ts`, `app/lib/editor/library.ts`
- Test: `app/lib/import/project.test.ts`, `app/lib/editor/library.test.ts`

**Interfaces — Produces:**
```ts
// lib/import/project.ts
export type FileStamp = { uuid?: string; revision?: number; savedAt?: Date };
export type ImportResult = {
  details: ProjectDetails;
  hasHeader: boolean;          // false: V1 or bare V2, `details` is only a fallback name
  stamp: FileStamp;
  data: Project;
  warnings: ImportWarning[];
};
toProjectFile(data: Project, details: ProjectDetails, stamp?: FileStamp): string
// lib/editor/library.ts
exportFileName(name: string, revision: number, savedAt: Date): string
exportProject(db, projectId): Promise<{ fileName: string; content: string }>
```
Schema additions to `$project`: `id: z.uuid().optional()`, `revision: z.number().int().positive().optional()`, `savedAt: z.iso.datetime().optional()`. The file's `id` is `stamp.uuid`.

`ImportResult.project` is replaced by `details`; `importProjectFile` builds the library entry from it.

- [ ] **Step 1: Write the failing tests.**

```ts
it('carries uuid, revision and time', ...)      // round trip: stamp toEqual what was written
it.each([{ id: 'x' }, { revision: 0 }, { revision: 1.5 }, { savedAt: 'yesterday' }])('refuses a header with %o', ...)
it('says whether a file had a header', ...)     // V1 sample and bare V2: hasHeader false; own download: true
it('names the export by revision and local time', () => {
  expect(exportFileName('My CYOA', 13, new Date(2026, 11, 31, 14, 32))).toBe('My-CYOA_r13_2026-12-31_1432.json');
});
it('seals the exported entry', ...)             // entry.sealed true; content's $project has id, revision 1, savedAt
```
Adapt the existing `names the export of %s` cases and the `$project).toEqual` assertions to the new fields.

- [ ] **Step 2:** `yarn test app/lib/import/project.test.ts app/lib/editor/library.test.ts` — FAIL.
- [ ] **Step 3:** Implement. `exportProject` reads the project and current entry and sets `sealed: true` in **one** `writing` transaction, then decompresses outside it. Header details and stamp come from the entry, falling back to the library entry. A project with no current entry exports `DefaultProject` and marks nothing. It still works for deleted projects.
- [ ] **Step 4:** `yarn test` — PASS.
- [ ] **Step 5:** Commit `feat(editor): export with uuid, revision and save time`.

---

### Task 4: Import rules

**Files:**
- Create: `app/lib/editor/fileImport.ts`, `app/lib/editor/fileImport.test.ts`
- Modify: `app/lib/editor/library.ts` (remove `importProjectFile`), `app/lib/editor/library.test.ts`, `app/composables/editor/useEditorLibrary.ts`

**Interfaces — Consumes:** Task 2's helpers, Task 3's `ImportResult`.
**Produces:**
```ts
parseProjectFile(text: string): Promise<ImportResult>              // ImportError('Not a JSON file')
findByUuid(db, uuid: string | undefined): Promise<EditorProject | undefined>   // deleted ones too
addImportedProject(db, file: ImportResult, options?: { asCopy?: boolean }): Promise<number>
type ImportCheck = {
  uuid: 'same' | 'mismatch' | 'missing';
  file: { name?: string; revision?: number; savedAt?: Date };
  current: { name: string; revision: number; savedAt: Date };
  needsConfirm: boolean;       // about age only; `uuid` is separate
  nextRevision: number;
};
checkImport(db, projectId, file): Promise<ImportCheck>             // reads only; works for deleted projects
importIntoProject(db, projectId, file, options?: { current?: EditorProjectVersion; adoptUuid?: boolean }):
  Promise<{ project: EditorProject; version: EditorProjectVersion; data: Project }>
```

Rules:
- `addImportedProject`: keeps the file's uuid, revision (else 1) and `savedAt` (else now). `asCopy` or no uuid: new uuid. A taken uuid without `asCopy`: `LibraryError`.
- `needsConfirm` = file time older than current, or file revision `<=` current, or the file has neither.
- `nextRevision` = file revision if higher than current, else current + 1.
- `importIntoProject`: always a new entry, `sealed: true`, `savedAt` = file's (else now). `hasHeader` false keeps the current details. Project `updatedAt` = now. Mismatch without `adoptUuid`, or a uuid another project has (deleted included): `LibraryError`, nothing written. A deleted target is refused. `current` goes through `checkCurrent`.

- [ ] **Step 1: Write the failing tests** (build files with `toProjectFile`):

```ts
it('keeps uuid, revision and time for a new uuid', ...)
it('gives a copy its own uuid', ...)
it('takes a higher revision from the file', ...)         // r15 onto r13 → 15; next forced save → 16
it('numbers an older file current + 1 and asks first', ...)  // needsConfirm true; r10 onto r13 → 14
it('asks before importing the same file again', ...)     // needsConfirm true
it('keeps the current details for a file without a header', ...)  // author and name unchanged, data replaced
it('is not overwritten by the next auto-save', ...)      // saveVersion right after → new id, imported entry intact
it('refuses a mismatched uuid unless adopting it', ...)
it('refuses to adopt a uuid another project has', ...)   // also when that project is deleted
it('changes nothing when refused', ...)                  // entry count and project record unchanged
```
In `library.test.ts`, use `parseProjectFile` + `addImportedProject(..., { asCopy: true })` where `importProjectFile` was.

- [ ] **Step 2:** `yarn test app/lib/editor` — FAIL.
- [ ] **Step 3:** Implement. Point `useEditorLibrary.importFile` at the two new functions with `asCopy: true` until Task 6 adds the question.
- [ ] **Step 4:** `yarn test` — PASS.
- [ ] **Step 5:** Commit `feat(editor): import a file into a project`.

---

### Task 5: Details dialog and version history

**Files:**
- Modify: `app/composables/editor/useEditorAutoSave.ts`, `app/composables/editor/useEditorLibrary.ts`, `app/components/editor/library/ProjectDetailsDialog.vue`, `app/components/editor/library/VersionHistoryDialog.vue`

**Interfaces — Produces:**
```ts
// useEditorAutoSave: true when done. For the open project, saves first and runs
// inside `scheduler.replace`, as `restoreVersion` does today; false = not saved or read-only.
changeStored(projectId: number, work: () => Promise<void>): Promise<boolean>
restoreVersion(projectId, versionId): Promise<boolean>     // now built on changeStored
saveDetails(projectId, details): Promise<boolean>
importFile(projectId, file: ImportResult, adoptUuid: boolean): Promise<boolean>
// useEditorLibrary: saveDetails(projectId, details), importIntoProject(projectId, file, adoptUuid)
```

- [ ] **Step 1:** Implement. `useEditorLibrary.saveDetails` passes `editorStore.version` when the project is open and stores the returned project and version (no data reload). `importIntoProject` reloads the editor exactly as `restoreVersion` does: share that code. Both call `requestVersionMaintenance` when an entry was added.
- [ ] **Step 2:** The details dialog calls `$autoSave.saveDetails`. The history row shows `r{revision}` before the counts, nothing when unnumbered.
- [ ] **Step 3:** `yarn test && yarn lint && yarn check` — clean.
- [ ] **Step 4:** In `yarn dev`: edit content, then edit details from the editor menu without saving. Expected: no "changed somewhere else" warning, the history shows the content save and then the details revision, and the next auto-save succeeds.
- [ ] **Step 5:** Commit `feat(editor): save details as a revision and number the history`.

---

### Task 6: Import dialogs and docs

**Files:**
- Create: `app/components/editor/library/ImportIntoDialog.vue`, `app/composables/editor/useImportDialog.ts`
- Modify: `app/components/editor/library/ProjectUpload.vue`, `LibraryTable.vue`, `app/components/editor/menu/EditorMenuBar.vue`, `app/composables/editor/useEditorLibrary.ts`, `docs/formats/v2.md`, `docs/v2-features.md`

**Interfaces — Consumes:** Task 4 and Task 5.
**Produces:** `useImportDialog().openImport(project: EditorProject, file?: ImportResult)`.

Dialog behaviour:
- Without `file`, a file picker (same limits as `ProjectUpload`).
- If the project is open here, `$autoSave.flush()` **before** `checkImport`; a failed save stops there.
- `uuid` `same` and not `needsConfirm`: import at once. Otherwise show one screen with the reasons (numbers and times of both; both titles on a mismatch; that a file has no UUID) and "Import anyway".
- Import goes through `changeProject` and `$autoSave.importFile`, locked like a restore (`lockEditor` in `VersionHistoryDialog.vue`: move it to a shared composable).
- A deleted project (from upload) is restored just before importing, only once confirmed.
- V1 warnings show before the dialog closes. Errors keep it open with a toast.

- [ ] **Step 1:** Build the dialog and composable. Add "Import file" to each non-deleted library entry (disabled when held) and the editor menu (disabled when read-only).
- [ ] **Step 2:** `ProjectUpload`: parse, then `findByUuid`. No match: add as today. Match: ask **Update** (opens the import dialog with the parsed file) or **Add a separate copy** (`asCopy: true`); only the copy when another tab holds it (`heldProjects`). Replace `useEditorLibrary.importFile` with `addFile(file: ImportResult, asCopy: boolean)`.
- [ ] **Step 3:** Docs: `$project` in `docs/formats/v2.md` (`id`, `revision`, `savedAt`; details now versioned). In `docs/v2-features.md`, add "Import a file into a project" and fix the metadata, export and history notes.
- [ ] **Step 4:** `yarn test && yarn lint && yarn check && yarn build` — clean.
- [ ] **Step 5: Browser run**, two profiles: export from one; import into the other (mismatch warning, adopt); edit and export; import back (imports at once, takes the higher number); re-import the same file (asks); with unsaved edits, import an older file (the prompt shows the number *after* saving); upload a known file (Update / copy).
- [ ] **Step 6:** Commit `feat(editor): import files into projects from the library and editor`.
