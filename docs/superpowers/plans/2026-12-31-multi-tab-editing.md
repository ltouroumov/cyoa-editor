# Multi-Tab Editing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One tab edits a project, other tabs read it and stay up to date, and a reader can take over.

**Architecture:** A Web Lock per project decides the writer; a `BroadcastChannel` of the same name carries the handover messages. A check inside the save transaction refuses stale writes whatever the lock says. Readers follow the project record with Dexie's `liveQuery` and reload.

**Tech Stack:** Web Locks, BroadcastChannel, Dexie 4.4, Vue 3.5, Pinia, PrimeVue 4.5, Vitest (Node 26 provides `navigator.locks` and `BroadcastChannel`, so tests use the real ones).

**Spec:** `docs/superpowers/specs/2026-12-31-multi-tab-editing-design.md`

## Global Constraints

- No database version change. No new dependencies.
- Logic in `app/lib/editor`; composables and stores only wrap it. `lib` never imports from `composables`.
- Without Web Locks the editor works as today, with no roles or banners; the save check still applies.
- A reader never writes to the project, including on open.
- No answer within 5 seconds offers a forced takeover; a writer that answered gets 60 seconds.
- A refused save discards the unsaved edits, reloads and says so.
- User-facing copy, exactly:
  - Banner: `Read-only.` `This project is being edited in another tab.` `Updated HH:mm.`; button `Take over editing`
  - While asking: `Asking the other tab to save and hand over…`
  - Old writer: `Another tab took over editing. Your changes were saved.`
  - Forced out: `Another tab took over editing. Unsaved changes here were lost.`
  - Inherited: `The other tab closed. You are now editing.`
  - Refused save: `This project changed somewhere else. Unsaved changes here were discarded.`
  - Takeover failed: `The other tab could not save, so it is still editing.`
  - No answer dialog: header `The other tab is not responding`, message `You can take over anyway. Changes it has not saved will be lost.`, button `Take over anyway`
  - Writer label: `Editing · 1 other tab`, `Editing · N other tabs`; nothing with no readers
  - Library tag: `Being edited in another tab`
  - Deleted: `This project was deleted.`
- Run tests with `yarn test`, types with `yarn check`, lint with `yarn lint`.

## Review Focus

1. Writer tab reloaded: the waiting reader takes the role, the reloaded tab is a reader (test in Task 2).
2. Two readers ask to take over at once: one succeeds, the other is told it failed, nobody is forced (Task 2).
3. The asking tab closes mid-handover: the writer resumes writing (Task 2).
4. A tab closes the project while it is still waiting or asking: it never becomes writer afterwards (Task 2).
5. The writer deletes what a reader is looking at: the reader goes to the content root, no crash (Task 3).

---

### Task 1: Refuse stale saves

**Files:**
- Modify: `app/lib/editor/library.ts` (`updateVersion`, `saveVersion`)
- Test: `app/lib/editor/library.test.ts`

**Interfaces:**
- Produces: `class StaleSaveError extends LibraryError` (message: `This project changed somewhere else.`). `saveVersion` keeps its signature; the version it returns now carries the stored `updatedAt`.

- [ ] **Step 1: Write the failing tests** (in the existing `describe`)

```ts
it('refuses a save over a change made elsewhere in the same version', async () => {
  const id = await createProject(db, 'A');
  const first = await openProject(db, id);
  const second = await openProject(db, id);
  await saveVersion(db, first.version, rename(first.data, 'first'));

  await expect(
    saveVersion(db, second.version, rename(second.data, 'second')),
  ).rejects.toThrow(StaleSaveError);
  const { data } = await openProject(db, id);
  expect(data.content.objects['@default']!.name).toBe('first');
});

it('refuses a save from a tab left on an older version', async () => {
  const id = await createProject(db, 'A');
  const first = await openProject(db, id);
  const second = await openProject(db, id);
  const newer = await saveVersion(db, first.version, first.data, {
    forceNew: true,
  });

  for (const forceNew of [false, true]) {
    await expect(
      saveVersion(db, second.version, second.data, { forceNew }),
    ).rejects.toThrow(StaleSaveError);
  }
  expect((await db.editor_projects.get(id))!.currentVersionId).toBe(newer.id);
});

it('accepts saves one after another', async () => {
  const id = await createProject(db, 'A');
  const { version, data } = await openProject(db, id);
  const once = await saveVersion(db, version, data);
  await expect(saveVersion(db, once, data)).resolves.toBeDefined();
});
```

- [ ] **Step 2:** `yarn test library.test` — FAIL, `StaleSaveError` is not exported.

- [ ] **Step 3: Implement.** Inside `saveVersion`'s transaction, after `findProject` and before either write: throw `StaleSaveError` when `project.currentVersionId !== current.id`, or when the stored row's `version` or `updatedAt?.getTime()` differs from `current`'s. A stored row that is missing keeps the existing "saved data is missing" error. `updateVersion` returns `updatedAt: now` with the rest.

- [ ] **Step 4:** `yarn test library.test` — PASS, existing tests included.

- [ ] **Step 5:** `git commit -m "fix(editor): refuse to save over a change made elsewhere"`

---

### Task 2: Roles and takeover

**Files:**
- Create: `app/lib/editor/projectRole.ts`
- Test: `app/lib/editor/projectRole.test.ts`

**Interfaces:**
- Produces:

```ts
export type Role = 'writer' | 'reader';
export type RoleReason =
  | 'opened' | 'inherited' | 'taken' | 'handed-over' | 'resumed' | 'forced-out' | 'stepped-down';
export type RoleTimings = { ack: number; save: number; resume: number; poll: number };
export const ROLE_TIMINGS: RoleTimings = { ack: 5000, save: 60_000, resume: 5000, poll: 2000 };

export type RoleHost = {
  /** Loads the latest saved data; awaited before the tab is told it writes. */
  prepareToWrite(): Promise<void>;
  /** Stops edits and saves. `false`: not saved, and edits are allowed again. */
  handOver(): Promise<boolean>;
  onRole(role: Role, reason: RoleReason): void;
  /** Writer only: how many tabs are waiting. */
  onReaders(count: number): void;
};

export type TakeOverResult = 'done' | 'failed' | 'no-answer';

export type ProjectSession = {
  takeOver(options?: { force: boolean }): Promise<TakeOverResult>;
  /** Gives the lock up and waits in line again. */
  stepDown(): void;
  leave(): void;
};

/** Resolves once the first role has been reported through `onRole`. */
export function joinProject(
  projectId: number, host: RoleHost,
  options?: { locks?: LockManager; timings?: RoleTimings },
): Promise<ProjectSession>;

export function heldProjects(locks?: LockManager): Promise<Set<number>>;
/** Runs `work` holding the project's lock. `false`: another tab holds it. */
export function withProjectLock(
  projectId: number, work: () => Promise<unknown>, locks?: LockManager,
): Promise<boolean>;
```

`locks` defaults to `globalThis.navigator?.locks`. Lock and channel name: `cyoa-editor:project:<id>`.

**Protocol** (the part the signatures do not determine):

1. Join: request with `ifAvailable`. Granted: writer, `'opened'`. Otherwise reader, `'opened'`, then queue a plain request with an `AbortSignal`; when granted: `prepareToWrite`, writer, `'inherited'`.
2. A lock is held by returning a promise that `leave`/`stepDown` resolve.
3. Takeover: the asker posts `request`. The writer posts `ack`, awaits `handOver()`, then posts `saved` or `failed`. A writer already handing over posts `failed`.
4. On `saved` the asker aborts its queued request and requests with `steal: true` (not release-and-queue: longer-waiting readers would get the role). `steal` cannot be combined with `signal` or `ifAvailable`.
5. After `saved` the old writer is `'handed-over'` and still holds the lock until stolen. Not stolen within `timings.resume`: writer again, `'resumed'`.
6. A holder whose lock is stolen sees its `request()` reject with `AbortError`: after step 5 it just queues again; otherwise reader, `'forced-out'`, then queue.
7. `no-answer`: no `ack` within `timings.ack`, or no `saved`/`failed` within `timings.save`. `force: true` steals without asking.
8. The writer polls `locks.query()` every `timings.poll` and reports the pending requests for its name.
9. After `leave`, no callback fires and a pending `takeOver` resolves `'failed'`.
10. No `locks`: writer, `'opened'`; `takeOver` resolves `'done'`; the rest do nothing. `heldProjects` is empty and `withProjectLock` just runs `work`.

- [ ] **Step 1: Write the failing tests**

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  type ProjectSession, type Role, type RoleReason,
  heldProjects, joinProject, withProjectLock,
} from '~/lib/editor/projectRole';

const timings = { ack: 100, save: 300, resume: 100, poll: 20 };
let nextId = 0;
const sessions: ProjectSession[] = [];
afterEach(() => sessions.splice(0).forEach((session) => session.leave()));

async function tab(projectId: number, handOver = async () => true) {
  const state = {
    role: undefined as Role | undefined,
    reason: undefined as RoleReason | undefined,
    readers: 0,
    prepared: 0,
  };
  const session = await joinProject(projectId, {
    prepareToWrite: async () => { state.prepared++; },
    handOver,
    onRole: (role, reason) => Object.assign(state, { role, reason }),
    onReaders: (count) => { state.readers = count; },
  }, { timings });
  sessions.push(session);
  return { state, session };
}
const until = (check: () => void) => vi.waitFor(check, { timeout: 1000 });
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe('project roles', () => {
  it('makes the first tab the writer and counts the readers', async () => {
    const id = ++nextId;
    const a = await tab(id);
    const b = await tab(id);
    expect([a.state.role, b.state.role]).toEqual(['writer', 'reader']);
    await until(() => expect(a.state.readers).toBe(1));
    expect(await heldProjects()).toContain(id);
  });

  it('gives a reader the role when the writer leaves, with fresh data', async () => {
    const id = ++nextId;
    const a = await tab(id);
    const b = await tab(id);
    a.session.leave();
    await until(() => expect(b.state.role).toBe('writer'));
    expect(b.state).toMatchObject({ reason: 'inherited', prepared: 1 });
    // The reloaded writer comes back behind it.
    expect((await tab(id)).state.role).toBe('reader');
  });

  it('gives the role to the asking tab, not the longest waiting one', async () => {
    const id = ++nextId;
    const a = await tab(id);
    const b = await tab(id);
    const c = await tab(id);
    expect(await c.session.takeOver()).toBe('done');
    expect(c.state).toMatchObject({ role: 'writer', reason: 'taken', prepared: 1 });
    await until(() => expect(a.state.reason).toBe('handed-over'));
    expect(b.state.role).toBe('reader');
  });

  it('leaves the writer in place when it cannot save', async () => {
    const id = ++nextId;
    const a = await tab(id, async () => false);
    const b = await tab(id);
    expect(await b.session.takeOver()).toBe('failed');
    expect([a.state.role, b.state.role]).toEqual(['writer', 'reader']);
  });

  it('can force a writer that does not answer', async () => {
    const id = ++nextId;
    let release!: () => void;
    // Holds the lock without listening, as a frozen tab does.
    void navigator.locks.request(`cyoa-editor:project:${id}`, () =>
      new Promise<void>((resolve) => { release = resolve; })).catch(() => {});
    const b = await tab(id);
    expect(await b.session.takeOver()).toBe('no-answer');
    expect(b.state.role).toBe('reader');
    expect(await b.session.takeOver({ force: true })).toBe('done');
    expect(b.state.role).toBe('writer');
    release();
  });

  it('tells a forced writer that it was forced out', async () => {
    const id = ++nextId;
    const a = await tab(id);
    const b = await tab(id);
    await b.session.takeOver({ force: true });
    await until(() => expect(a.state).toMatchObject({ role: 'reader', reason: 'forced-out' }));
  });

  it('lets one of two askers through without forcing', async () => {
    const id = ++nextId;
    await tab(id, async () => { await pause(50); return true; });
    const b = await tab(id);
    const c = await tab(id);
    const results = await Promise.all([b.session.takeOver(), c.session.takeOver()]);
    expect(results.sort()).toEqual(['done', 'failed']);
  });

  it('resumes writing when the asker goes away mid-handover', async () => {
    const id = ++nextId;
    const a = await tab(id, async () => { await pause(50); return true; });
    const b = await tab(id);
    const asking = b.session.takeOver();
    await pause(10);
    b.session.leave();
    expect(await asking).toBe('failed');
    await until(() => expect(a.state).toMatchObject({ role: 'writer', reason: 'resumed' }));
  });

  it('never makes a tab that has left the writer', async () => {
    const id = ++nextId;
    const a = await tab(id);
    const b = await tab(id);
    b.session.leave();
    a.session.leave();
    await pause(50);
    expect(b.state).toMatchObject({ role: 'reader', prepared: 0 });
    expect(await heldProjects()).not.toContain(id);
  });

  it('runs an action only on a project nobody holds', async () => {
    const id = ++nextId;
    const work = vi.fn(async () => {});
    expect(await withProjectLock(id, work)).toBe(true);
    await tab(id);
    expect(await withProjectLock(id, work)).toBe(false);
    expect(work).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2:** `yarn test projectRole` — FAIL, module not found.
- [ ] **Step 3: Implement** `app/lib/editor/projectRole.ts` to the interface and protocol above.
- [ ] **Step 4:** `yarn test projectRole` — PASS.
- [ ] **Step 5:** `git commit -m "feat(editor): decide which tab writes to a project"`

---

### Task 3: Reading without writing

**Files:**
- Modify: `app/lib/editor/library.ts` (`openProject`)
- Modify: `app/lib/editor/screenStack.ts`
- Create: `app/lib/editor/watchProject.ts`
- Test: `library.test.ts`, `screenStack.test.ts`, `watchProject.test.ts` in `app/lib/editor/`

**Interfaces:**
- Produces:
  - `openProject(db, projectId, options?: { write: boolean })` — default `write: true`. With `false` a project with no version yet returns an unstored version (`id: 0`) of `DefaultProject`.
  - `stackExists(stack: any[], data: Project): boolean` in `screenStack.ts`.
  - `watchProject(db, projectId, onChange: (project: EditorProject | null) => void): () => void` — calls `onChange` once with the current state, then on every change; `null` when deleted or gone. Returns the unsubscribe.

- [ ] **Step 1: Write the failing tests**

```ts
// library.test.ts
it('opens for reading without writing anything', async () => {
  const id = (await db.editor_projects.add({
    name: 'Bare', tags: [], currentVersion: 1,
    createdAt: new Date(), updatedAt: new Date(),
  }))!;
  const { data, version } = await openProject(db, id, { write: false });
  expect(data).toEqual(DefaultProject);
  expect(version.id).toBe(0);
  expect(await db.editor_projects_versions.count()).toBe(0);
});

// screenStack.test.ts
it('tells whether every screen of a stack still has its subject', () => {
  const data = structuredClone(DefaultProject);
  const page = data.content.children['@root']![0]!.id;
  expect(stackExists([], data)).toBe(true);
  expect(stackExists([{ type: 'edit-page', pageId: page }], data)).toBe(true);
  for (const screen of [
    { type: 'edit-page', pageId: 'gone' },
    { type: 'edit-row', rowId: 'gone' },
    { type: 'edit-choice', choiceId: 'gone' },
    { type: 'edit-score', scoreId: 'gone' },
    { type: 'edit-style', styleId: 'gone' },
    { type: 'edit-image', imageId: 'gone' },
  ]) {
    expect(stackExists([screen], data)).toBe(false);
  }
});

// watchProject.test.ts (same db setup as library.test.ts)
it('reports saves, renames and deletion', async () => {
  const id = await createProject(db, 'A');
  const seen: (string | null)[] = [];
  const stop = watchProject(db, id, (p) => seen.push(p && p.name));
  await vi.waitFor(() => expect(seen).toEqual(['A']));
  const { version, data } = await openProject(db, id);
  await saveVersion(db, version, data);
  await vi.waitFor(() => expect(seen).toEqual(['A', 'A']));
  await updateDetails(db, id, { name: 'B', tags: [] });
  await vi.waitFor(() => expect(seen.at(-1)).toBe('B'));
  await deleteProject(db, id);
  await vi.waitFor(() => expect(seen.at(-1)).toBeNull());
  stop();
});
```

- [ ] **Step 2:** `yarn test lib/editor` — the three new tests FAIL.
- [ ] **Step 3: Implement.** `watchProject` uses Dexie's `liveQuery` on `db.editor_projects.get`, which also sees other tabs' writes.
- [ ] **Step 4:** `yarn test lib/editor` — PASS.
- [ ] **Step 5:** `git commit -m "feat(editor): read and follow a project without writing to it"`

---

### Task 4: Wire roles into the editor

**Files:**
- Create: `app/composables/editor/useProjectSession.ts` (Pinia store `editor/session`)
- Modify: `app/composables/editor/useEditorStore.ts`, `useEditorLibrary.ts`, `useEditorAutoSave.ts`, `useProjectWriter.ts`, `useProjectMoveUtils.ts`, `useProjectClipboard.ts`, `draft/useDraft.ts`, `draft/useSaveDraft.ts`
- Modify: `app/pages/editor.vue`, `app/components/editor/library/LibraryTable.vue` (`doLoad`)

**Interfaces:**
- Consumes: Tasks 1–3.
- Produces:
  - `useEditorStore`: `role: Ref<Role>` (default `'writer'`), `handingOver: Ref<boolean>`, `readOnly: ComputedRef<boolean>` (`role === 'reader' || handingOver`), `dialogEpoch: Ref<number>`.
  - `useProjectSession`: `open(projectId: number): Promise<void>`, `openFromHash()`, `takeOver(force?: boolean): Promise<TakeOverResult>`, `close(): void`, `readers: Ref<number>`, `asking: Ref<boolean>`.
  - `useEditorLibrary().loadProject(projectId, options: { write: boolean; restoreNavigation?: boolean })`, `refreshProject()`.
  - `useEditorAutoSave().flush(): Promise<boolean>`, `discard(): void` (the scheduler's `reset`).

Behaviour:

- **Dependencies go one way:** session → auto-save → library. The library does not import the session. `initializeFromHash` moves to the session as `openFromHash`.
- `open`: `joinProject`, then `loadProject` with `write: role === 'writer'`; leave if loading failed. The session leaves when `editorStore.project` becomes `null` and when the editor page unmounts, and resets `role` to `'writer'`.
- `refreshProject`: `openProject(..., { write: false })`; if `!stackExists(stack, data)`, `clearStack('content')` and `await nextTick()`; then `importData`, set `project` and `version`, and discard the save state. Keep the stack otherwise, so the reader stays put. Refreshes run one after another.
- Reader: `watchProject` runs and calls `refreshProject`; `null` unloads the project and shows `This project was deleted.`
- `prepareToWrite` is `refreshProject`. `role` changes only in `onRole`.
- `handOver`, in this order: `pendingEdits.flush()`; `handingOver = true`; `await autoSave.flush()` (saves even with auto-save off); on success close dialogs (`dialogEpoch++`, `useConfirm().close()`, close the omnibar) and return `true`; on failure `handingOver = false`, return `false`. `onRole` clears `handingOver`.
- `editor.vue`: `<DynamicDialog :key="editorStore.dialogEpoch" />`. A forced-out or stepped-down tab closes dialogs the same way.
- `saveProject` returns without writing when `editorStore.role === 'reader'` (not `readOnly`: the handover save must run).
- Refused save: in the auto-save `save` callback, catch `StaleSaveError`, show the refused-save toast, and call the session's handler (step down, then refresh). Resolve, so the scheduler does not retry. The session registers that handler with `useEditorAutoSave().onStale(handler)`; without Web Locks the handler only refreshes.
- `forced-out` refreshes (discarding) and shows its toast. `handed-over` and `inherited` show theirs.
- Guards, all on `editorStore.readOnly`: every function of `useProjectWriter`, `useProjectMoveUtils` and `useProjectClipboard`, the flush in `useDraft`, and `commit` in `useSaveDraft` do nothing. In a reader `useSaveDraft` also re-reads its draft when the store value changes.

- [ ] **Step 1:** Implement the store fields, the guards and the library and auto-save changes.
- [ ] **Step 2:** Implement `useProjectSession` and wire `editor.vue` and `LibraryTable.vue`.
- [ ] **Step 3:** `yarn test && yarn check && yarn lint` — all pass, no new errors.
- [ ] **Step 4:** With `yarn dev`, open one project in two tabs. In tab A rename a page: tab B shows it within about 6 seconds. Close tab A: tab B shows the inherited toast and can edit.
- [ ] **Step 5:** `git commit -m "feat(editor): give one tab the right to edit a project"`

---

### Task 5: Show the role and take over

**Files:**
- Create: `app/components/editor/ReadOnlyBanner.vue`
- Modify: `app/components/editor/ProjectEditor.vue` (banner under `EditorMenuBar`)
- Modify: `app/components/editor/menu/EditorMenuBar.vue`, `MenuItem.vue`

**Interfaces:**
- Consumes: `useProjectSession` (`takeOver`, `asking`, `readers`), `editorStore.role` / `project.updatedAt` / `readOnly`.
- Produces: `MenuItem` gets an optional `disabled?: boolean` (dimmed, emits no `click`).

Behaviour:

- Banner shows when `role === 'reader'`, with the copy above; `HH:mm` is `project.updatedAt`. While `asking`, its text is replaced and the button disabled.
- `takeOver()` result `'failed'`: error toast. `'no-answer'`: the confirm dialog (`group: 'modal'`); accept calls `takeOver(true)`, cancel changes nothing.
- Writer label in the menu bar, left of `AutoSaveStatus`, only with `readers > 0`.
- `AutoSaveStatus` is hidden for readers.
- In the menu, `Project Details`, `Version History`, `Auto-Save` and `Save Project` are disabled when `readOnly`. `Close Project` stays.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `yarn check && yarn lint` — pass.
- [ ] **Step 3:** In two tabs: banner in B, `Editing · 1 other tab` in A. With auto-save disabled, edit in A, take over in B: B has the edit, A shows the banner and the saved toast. Pause A's JavaScript in dev tools, take over in B: after 5 seconds the dialog appears.
- [ ] **Step 4:** `git commit -m "feat(editor): show each tab's role and take over"`

---

### Task 6: Read-only screens

**Files:**
- Create: `app/components/editor/utils/ReadOnlyArea.vue`
- Modify: `ScreenActions.vue`, `ClipboardPanel.vue`, and under `screens/`: `content/{PageScreen,RowScreenHeader,ChoiceScreen,RowCard,ChoiceCard,AddonCard,ButtonCard}.vue`, `content/utils/CardMenu.vue`, `content/scores/EditScoreScreen.vue`, `styles/EditStyleScreen.vue`, `media/EditImageScreen.vue`

**Interfaces:**
- Produces: `ReadOnlyArea` — a `div` around its slot with `:inert="editorStore.readOnly"` and `opacity-60` while read-only; classes pass through.

Wrap exactly what changes the project, never what navigates, searches or pages:

| File | Wrap |
|---|---|
| `ScreenActions` | the action buttons |
| `CardMenu` | the menu button |
| `RowCard`, `ChoiceCard`, `AddonCard`, `ButtonCard` | the move and layout controls |
| `PageScreen` | the name / layout / style grid, not the rows list |
| `RowScreenHeader` | the whole form |
| `ChoiceScreen` | the forms, not the addons list |
| `EditScoreScreen`, `EditStyleScreen`, `EditImageScreen` | the whole screen |
| `ClipboardPanel` | the entries |

Check for any other control that changes the project (`grep -rnE "projectWriter|clipboardUtils|useDraft|defineModel" app/components/editor`) and cover it. There is no drag and drop to disable today.

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `yarn check && yarn lint` — pass.
- [ ] **Step 3:** In a reader, visit every screen (content, page, row, choice, scores, score, styles, style, media, image): nothing can be changed, including by keyboard (Tab), and navigation, filters and search work. In the writer, delete the row the reader is showing: the reader goes to the content root with no console error.
- [ ] **Step 4:** `git commit -m "feat(editor): make the editor read-only for readers"`

---

### Task 7: Library

**Files:**
- Modify: `app/components/editor/library/LibraryTable.vue`, `ProjectDetailsDialog.vue`, `VersionHistoryDialog.vue`

**Interfaces:**
- Consumes: `heldProjects`, `withProjectLock` (Task 2).

Behaviour:

- The table reads `heldProjects()` on mount and every second. A held project shows the tag; its Details, History and Delete buttons are disabled.
- Delete, saving details and restoring a version each run inside `withProjectLock`; on `false` show an error toast with the tag's text and leave the dialog open. Skip the lock when the project is the one open in this tab (it already holds it).

- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `yarn test && yarn check && yarn lint` — pass.
- [ ] **Step 3:** With the project open in tab A, tab B's library shows the tag within a second; Open, Clone and Export work. Close it in A: the tag goes. Open the details dialog in B first, then open the project in A, then press Save in B: refused.
- [ ] **Step 4:** `git commit -m "feat(editor): protect a project open in another tab in the library"`

---

### Task 8: Docs and full run

**Files:**
- Modify: `docs/v2-features.md:73` — `| Handle the same project open in two tabs | \`[Done]\` | One tab edits, the others are read-only and can take over |`

- [ ] **Step 1:** Update the line.
- [ ] **Step 2:** `yarn test && yarn check && yarn lint && yarn build` — all pass.
- [ ] **Step 3:** Browser run with three tabs and the large project in `docs/tmp/`: open, reload a reader, take over with unsaved changes and auto-save disabled, reload the writer (a reader takes the role), close the writer, the library actions, and a dialog left open in the writer during a takeover (it closes, the input is dropped, no error).
- [ ] **Step 4:** `git commit -m "docs: mark multi-tab editing done"`
