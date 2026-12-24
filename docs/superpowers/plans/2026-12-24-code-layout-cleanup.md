# Code Layout Cleanup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move all support code into `app/lib`, make composables and stores thin wrappers, and keep V1 (viewer) and V2 (editor) clearly apart, with no change in behaviour.

**Architecture:** `app/lib/{types,viewer,editor,import,shared}` holds plain TypeScript. `app/composables/{viewer,editor,shared}` holds reactive state and calls `lib`. Components stay in place, with logic moved out.

**Tech Stack:** Nuxt 4 (SPA), Vue 3, Pinia, Dexie, ramda, Vitest, TypeScript strict.

**Spec:** `docs/superpowers/specs/2026-12-24-code-layout-cleanup-design.md`

## Global Constraints

- No change in behaviour, UI or stored data. No bug fixes mixed in (the `addChild` bug stays).
- Pinia ids stay: `project`, `viewer`, `viewer-settings`, `points`, `project-v2`, `editor`, `editor/auto-save`. Dexie name, versions and table names stay.
- Values computed once today (point totals, lookup maps) stay computed once.
- Component file names never change (registered by file name).
- `lib` has no `ref`, `computed`, Pinia or Nuxt composables, and never imports from `composables` or `components`. Imports of `lib` are explicit, using `~/lib/...`.
- `lib/viewer` and `lib/editor` never import each other. `lib/shared` imports neither. Anyone may import `lib/types`. Only `lib/import` knows both V1 and V2.
- Move files with `git mv`. Tests sit next to the file they test.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.
- Work on branch `refactor/code-layout` (first commit: the spec and this plan).

## The gate

Run at the end of every task, before committing:

```bash
yarn test && yarn check && yarn build
yarn lint
```

Expected: tests, type check and build succeed. Lint reports no new problems. The baseline today is 3 errors and 40 warnings; Task 1 records the new numbers.

## Review Focus

1. Switching from one project to another: lookups and point totals must show the new project, not values captured from the old one. (Test in Task 4.)
2. A saved build or import code naming choices that no longer exist: they are ignored and the rest loads. (Test in Task 4.)
3. Search and caching in a production build, where worker paths can break while unit tests pass. (`yarn preview` check in Task 2.)
4. Old or damaged saved display settings in `localStorage`: they are repaired, not a crash. (Test in Task 3.)
5. An import code with a damaged `notes=` part: the choices still load. (Test in Task 5.)

---

### Task 1: Reference file and rules

**Files:**
- Move: `app/composables/conditions.ref.js` → `docs/reference/legacy-icyoa-conditions.js`
- Modify: `eslint.config.mjs` (add `'docs/reference/**'` to `ignores`), `.claude/CLAUDE.md`

- [ ] **Step 1:** `git checkout -b refactor/code-layout`, then commit the spec and plan (`docs: design and plan for the code layout cleanup`).
- [ ] **Step 2:** Move the file, add a header comment saying it is reference code copied from the legacy ICYOA viewer/editor and is not part of the app, and add the ignore.
- [ ] **Step 3:** Add a "Code layout rules" section to `CLAUDE.md` with the five rules from the spec ("Rules to add to CLAUDE.md"), each on its own line.
- [ ] **Step 4:** Run the gate. Write the new lint counts into "The gate" above.
- [ ] **Step 5:** Commit (`chore: move legacy reference code and add layout rules`).

### Task 2: Move types and plain code into `lib`

**Files (move; paths relative to `app/`):**

| From | To |
|---|---|
| `composables/project/types/v1/`, `types/v2/` | `lib/types/v1/`, `lib/types/v2/` |
| `composables/viewer/types.ts` | `lib/types/viewer/library.ts` |
| `composables/viewer/cache/types.ts` | `lib/types/viewer/cache.ts` |
| `composables/viewer/search/types.ts` | `lib/types/viewer/search.ts` |
| `components/viewer/utils/types.ts` | `lib/types/viewer/builds.ts` |
| `components/editor/menu/types.ts` | `lib/types/editor/menu.ts` |
| `composables/shared/tables/` | `lib/shared/tables/` |
| `composables/utils/{url,debounce,sleep,mapWithIndex}.ts` | `lib/shared/` |
| `composables/utils.ts` | split: `lib/shared/buffer.ts`, `lib/shared/file.ts` (`readFileContents`), `lib/shared/timeIt.ts` |
| `composables/shared/useDexie.ts` | `AppDb`, `createDexie` → `lib/shared/db.ts`; `DexieProvider`, `useDexie` stay |
| `composables/conditions.ts` (+test) | `lib/viewer/conditions.ts` |
| `composables/text.ts`, `composables/viewer.ts` | `lib/viewer/text.ts`, `lib/viewer/viewContext.ts` |
| `composables/viewer/{pointMutators,belowZero,scoreSign}.ts` (+tests) | `lib/viewer/points/` |
| `composables/viewer/{reqFilterVisible,rowLayout}.ts` (+tests), `components/viewer/style/sizes.ts` | `lib/viewer/layout/` |
| `composables/store/{deactivate,rowDeselect}.ts` (+tests) | `lib/viewer/selection/` |
| `components/viewer/style/engine.ts` | `lib/viewer/style/engine.ts` |
| `components/viewer/utils/build.ts` | `lib/viewer/builds.ts` |
| `composables/viewer/cache/{worker,utils}.ts` | `lib/viewer/cache/` |
| `composables/viewer/search/{worker,norm}.ts` (+test) | `lib/viewer/search/` |
| `composables/project/defaults.ts`, `composables/editor/const.ts` | `lib/editor/defaults.ts`, `lib/editor/const.ts` |
| `composables/project/import.ts` | `lib/import/project.ts` |
| `composables/project/import/` | `lib/import/` |
| `composables/project/schema/` | `lib/import/schema/` |

**Interfaces:**
- Produces: `lib/types/viewer/selection.ts` exporting `Selections` and `IndexMapT` (moved out of `store/project.ts`). All other exports keep their names at the paths above.

- [ ] **Step 1:** Move the files and rewrite every import, including relative ones (`../conditions` in `rowDeselect.ts`, `./worker?worker` in `useCacheWorker.ts`).
- [ ] **Step 2:** Add explicit imports wherever code relied on Nuxt auto-imports of these symbols. Known candidates: `ViewAddon.vue` (`formatText`), `useBackpack.ts` (`buildConditions`), `ViewParents.vue` (`ViewContext`), `ProjectLoadOverlay.vue` (`bufferToString`).
- [ ] **Step 3:** In `lib/viewer/search/worker.ts`, replace the Vue `ref`/`computed` lookups with plain variables and maps rebuilt when the `init` message arrives. Remove any other `vue` import under `lib`.
- [ ] **Step 4:** Check the boundaries. Run `grep -rnE "~/(composables|components)|from 'vue'|from 'pinia'" app/lib`. Expected: no output (type-only imports of `vue` are allowed).
- [ ] **Step 5:** Run the gate. Then run `yarn preview`, load a project, search it, and download it for offline use. Expected: results appear and the download completes.
- [ ] **Step 6:** Commit (`refactor: move types and plain code into lib`).

### Task 3: Composables and stores by side

**Files (relative to `app/composables/`):**

| From | To |
|---|---|
| `store/project.ts` | `viewer/useViewerProjectStore.ts` |
| `store/viewer.ts`, `store/settings.ts` | `viewer/useViewerStore.ts`, `viewer/useSettingStore.ts` |
| `viewer/cache/{useCacheWorker,useImageCache}.ts` | `viewer/` |
| `project/{useProjectStore,useProjectClipboard,useProjectMoveUtils}.ts` | `editor/` |

- Delete: `editor/types.ts` (empty)
- Create: `app/lib/viewer/displaySettings.ts`, `app/lib/viewer/displaySettings.test.ts`

**Interfaces:**
- Produces: `useViewerProjectStore()`, `useViewerProjectRefs()` (renamed from `useProjectStore`, `useProjectRefs` in the V1 store only). The V2 `useProjectStore` keeps its name.
- Produces, in `lib/viewer/displaySettings.ts`: the types `DisplaySettings`, `DisplaySettingsValue`; `DefaultDisplaySettings`; `DisplaySettingsPresets`; `resolveDisplaySettings(value: DisplaySettingsValue, overrides?: Partial<DisplaySettings>): DisplaySettings`; `repairDisplaySettings(value: DisplaySettingsValue): DisplaySettingsValue` (returns a new value; the store assigns it in `afterHydrate`).

- [ ] **Step 1:** Write the tests.

```ts
const custom = (settings?: object, extra = {}) =>
  ({ type: 'custom', settings, ...extra }) as any;

it('replaces custom settings that are missing', () => {
  expect(repairDisplaySettings(custom(undefined, { name: 'x' }))).toEqual({
    type: 'custom',
    settings: DefaultDisplaySettings,
  });
});
it('replaces custom settings with the wrong keys', () => {
  expect(repairDisplaySettings(custom({ hideRowText: true }))).toEqual({
    type: 'custom',
    settings: DefaultDisplaySettings,
  });
});
it('drops leaked settings from a preset', () => {
  expect(
    repairDisplaySettings({ type: 'preset', name: 'minimal', settings: {} } as any),
  ).toEqual({ type: 'preset', name: 'minimal' });
});
it('applies overrides on top of a preset', () => {
  const result = resolveDisplaySettings(
    { type: 'preset', name: 'minimal' },
    { hideRowText: false },
  );
  expect(result.hideRowText).toBe(false);
  expect(result.hideRowImages).toBe(true);
});
```

- [ ] **Step 2:** Run `yarn test displaySettings`. Expected: FAIL, module not found.
- [ ] **Step 3:** Create the module from the code in the settings store and make the store call it. Keep the store's `resolveDisplaySettings(overrides?)` method.
- [ ] **Step 4:** Move the files, do the rename, and update imports (including `usePoints.test.ts`).
- [ ] **Step 5:** Check `ls app/composables` shows only `editor shared viewer`.
- [ ] **Step 6:** Run the gate, then commit (`refactor: group composables and stores by side`).

### Task 4: Selection rules and points

**Files:**
- Create: `app/lib/viewer/testing/fixtureProject.ts`, `app/composables/viewer/useViewerProjectStore.test.ts`
- Create: `app/lib/viewer/projectIndex.ts`, `app/lib/viewer/projectFile.ts`, `app/lib/viewer/points/totals.ts`, `app/lib/viewer/selection/select.ts`
- Modify: `useViewerProjectStore.ts`, `usePoints.ts`, `usePoints.test.ts`

**Interfaces:**
- Produces, `lib/types/viewer/selection.ts`:
  `type ProjectLookup = { rows: ProjectRow[]; groups: RowGroup[]; pointTypes: PointType[]; getObject(id): ProjectObj; getRow(id): ProjectRow; getObjectRow(id): string; getPointType(id): PointType }` and `type ScoreAcc = { cost: number; gain: number }` (moved from `usePoints.ts`).
- `projectIndex.ts`: `indexRows(rows)`, `indexObjects(rows)`, `indexPointTypes(pointTypes)` (each `Record<string, T>`), `mapObjectRows(rows): Record<string, string>`, `buildIndexMap(rows): IndexMapT`, `findAddon(obj, addonId: string | number): { index: number; data: ObjAddon }`.
- `projectFile.ts`: `parseProjectFile(contents: string, fileName: string, projectId?: string): Promise<ProjectFile>`.
- `points/totals.ts`: `computeSelectionScores(lookup, selected, globalSelected?): Record<string, ScoreAcc>`, `computePointTotals(lookup, selected): Record<string, number>`.
- `selection/select.ts`: `applySelection(lookup, current: Selections, target: string | Selections, isSelected: boolean, clearChoices?: boolean): Selections | null` (`null` means blocked by a below-zero rule), `incrementAmount(obj, current: number, by: number): number`, `decrementAmount(obj, current: number, by: number): number`.

- [ ] **Step 1:** Write the fixture: `makeProject(): ProjectFile`. Every object has `id`, `title` (the id upper-cased), `requireds: []`, `scores: []`, `addons: []`, `groups: []`, `text: ''`; every row has `requireds: []`, `resultGroupId: ''`, `allowedChoices: 0`, unless stated.
  - `pointTypes`: `{ id: 'p', startingSum: 10, activatedId: '' }`, `{ id: 'q', startingSum: 5, activatedId: '', belowZeroNotAllowed: true }`
  - row `r1` (`resultGroupId: 'g'`): `a`; `b`; `e` (requires `a`: `{ type: 'id', required: true, reqId: 'a', requireds: [] }`); `f` (`activateOtherChoice: true, activateThisChoice: 'b'`); `g` (`deactivateOtherChoice: true, deactivateThisChoice: 'a'`); `h` (score `{ id: 'q', value: '20', requireds: [] }`); `k` (`cleanACtivatedOnSelect: true`); `m` (`isSelectableMultiple: true, numMultipleTimesPluss: '3', numMultipleTimesMinus: '0'`, score `{ id: 'p', value: '1', requireds: [] }`)
  - row `r2` (`allowedChoices: 1`): `c`, `d`
  - `backpack`: one row `{ id: 'bp', title: 'Result', resultGroupId: 'g', objects: [], requireds: [] }`; `groups: []`
- [ ] **Step 2:** Write the store tests against the **current** store (set up as `usePoints.test.ts` does).

```ts
const select = (id: string, on = true) => store.setSelected(id, on);

it('selects and deselects', () => {
  select('a'); expect(store.selected).toEqual({ a: 1 });
  expect(store.buildModified).toBe(true);
  select('a', false); expect(store.selected).toEqual({});
});
it('drops choices whose requirement is lost', () => {
  select('a'); select('e'); expect(store.selected).toEqual({ a: 1, e: 1 });
  select('a', false); expect(store.selected).toEqual({});
});
it('replaces the oldest choice at the row limit', () => {
  select('c'); select('d'); expect(store.selected).toEqual({ d: 1 });
});
it('activates and releases linked choices', () => {
  select('f'); expect(store.selected).toEqual({ f: 1, b: 1 });
  select('f', false); expect(store.selected).toEqual({});
});
it('deactivates other choices', () => {
  select('a'); select('g'); expect(store.selected).toEqual({ g: 1 });
});
it('clears everything on a cleaning choice', () => {
  select('a'); select('k'); expect(store.selected).toEqual({ k: 1 });
});
it('blocks a single select below zero but not a bulk one', () => {
  select('h'); expect(store.selected).toEqual({});
  store.setSelected({ h: 1 }, true); expect(store.selected).toEqual({ h: 1 });
});
it('keeps multi-select amounts within bounds', () => {
  for (let i = 0; i < 5; i++) store.incSelected('m');
  expect(store.selected).toEqual({ m: 3 });
  for (let i = 0; i < 3; i++) store.decSelected('m');
  expect(store.selected).toEqual({});
});
it('ignores unknown ids in a bulk selection', () => {
  store.setSelected({ a: 1, zzz: 1 }, true, true);
  expect(store.selected).toEqual({ a: 1 });
});
it('uses the new project after a switch', () => {
  const { points } = usePoints();
  select('m'); expect(points.value.p).toBe(9);
  const next = makeProject();
  next.data.pointTypes[0].startingSum = 100;
  store.store = { status: 'loaded', file: next, local: false };
  expect(points.value.p).toBe(99);
  expect(store.getPointType('p').startingSum).toBe(100);
});
```

- [ ] **Step 3:** Run `yarn test useViewerProjectStore`. Expected: PASS on the unchanged store. If one fails, the expectation is wrong: correct it to what the code does and tell the user.
- [ ] **Step 4:** Commit (`test: record viewer selection behaviour`).
- [ ] **Step 5:** Create the four `lib` modules from the store and `usePoints.ts`. `applySelection` calls `computePointTotals` directly. Drop the `removedIds` block. `incSelected`/`decSelected` keep their current flow (no `buildModified`, no incompatibility pass) and use the two amount functions.
- [ ] **Step 6:** Reduce the store to state, computed lookups, `loadProject`/`unloadProject` and calls into `lib`. It exposes `lookup: ComputedRef<ProjectLookup>`, used by `usePoints`, whose points store stays a single shared `computed`.
- [ ] **Step 7:** Run `yarn test`. Expected: PASS with the tests unedited.
- [ ] **Step 8:** Run the gate, then commit (`refactor: move selection rules and points into lib`).

### Task 5: Backpack, export, import codes and builds

**Files:**
- Create tests: `app/composables/viewer/{useBackpackExport,useBackpackImport,useBuildLibrary}.test.ts`
- Create: `app/lib/viewer/{backpack,export,importCode,render}.ts`, `app/lib/shared/download.ts`
- Modify: `app/lib/viewer/builds.ts`, `useBackpack.ts`, `useBackpackExport.ts`, `useBackpackImport.ts`, `useBackpackRender.ts`, `useBuildLibrary.ts`

**Interfaces:**
- Consumes: `ProjectLookup`, `computeSelectionScores`, `makeProject()`.
- `backpack.ts`: `groupPackRows(input: { lookup: ProjectLookup; backpack: ProjectRow[]; indexMap: IndexMapT; selected: Selections; points: Record<string, number> }): PackRow[]`; `PackRow`, `PackRowChoice` move to `lib/types/viewer/backpack.ts`.
- `export.ts`: `formatExportText({ packRows, buildNotes }, options): string`, `formatLegacyExportCode(selected, getObject): string`, `formatExportCode(selected, buildNotes): string`, `formatExportMarkdown({ projectName, pointTypes, selected, points, packRows, buildNotes, getObject, getPointType }): string`.
- `importCode.ts`: `parseImportCode(code: string | undefined): ImportResult | null`.
- `builds.ts`: adds `selectionsFromBuild(build): Selections`, `createBuildBackup(builds, exportedAt: Date): { version: 1; exportedAt: string; builds: SavedBuildData[] }`, `shouldReplaceBuild(existing: SavedBuildData | undefined, incoming: SavedBuildData): boolean`.
- `render.ts`: `copyStyles(source, target)`, `loadFrame(url): Promise<HTMLIFrameElement>`, `openWindow(url): Promise<Window>`, `elementToSvgBlob(node): Promise<Blob>`, `svgToPngUrl(svg: Blob): Promise<string>`.
- `download.ts`: `downloadUrl(url: string, fileName: string): void`, `downloadBlob(blob: Blob, fileName: string): void`.

- [ ] **Step 1:** Write tests against the **current** composables, with a loaded `makeProject()` store.

```ts
// import codes
expect(read(',a,b/ON#3,')).toEqual({ selections: { a: 1, b: 3 }, notes: undefined });
expect(read('a;b:2')).toEqual({ selections: { a: 1, b: 2 }, notes: undefined });
expect(read('   ')).toBeNull();
expect(read('a;notes=%%%')?.selections).toEqual({ a: 1 });

// export, after setSelected({ a: 1, m: 2 }, true, true)
expect(createExportCode({})).toBe('a;m:2');
expect(createExportCode({ legacy: true })).toBe('a,m/ON#2');
expect(createExportText({ exportHeaders: true, exportAddons: false }))
  .toBe('**Result**\nA, M x 2');

// with a note { 'obj:a': { id: 'obj:a', title: '', text: 'hi' } }
expect(read(createExportCode({}))?.notes).toEqual(store.buildNotes);
expect(createExportText({ exportHeaders: true, exportAddons: false }))
  .toBe('**Result**\nA, M x 2\n\n==Build Notes==\n**Result**\nA: hi');
```

For Markdown, capture the `Blob` passed to `URL.createObjectURL` (stub `document` and `URL`) and assert `toMatchSnapshot()`.

For builds, mock `~/composables/shared/useDexie` with an in-memory `viewer_builds` (`get`, `put`):

```ts
// loadBuild from grouped items
lib.loadBuild({ groups: [{ rowId: 'r1', title: '', items: [{ objId: 'a', count: 1, title: 'A' }] }] } as any);
expect(store.selected).toEqual({ a: 1 });
expect(store.buildModified).toBe(false);
// importBuilds: newer wins, older is skipped
expect(await lib.importBuilds([older])).toEqual({ imported: 0, skipped: 1 });
expect(await lib.importBuilds([newer])).toEqual({ imported: 1, skipped: 0 });
```

- [ ] **Step 2:** Run `yarn test`. Expected: PASS on unchanged code. Commit (`test: record backpack, export and build behaviour`).
- [ ] **Step 3:** Extract the modules. The composables read the refs, call `lib`, and keep toasts, `nextTick` and mounting `BackpackExportWrapper`.
- [ ] **Step 4:** Run `yarn test`. Expected: PASS with tests and snapshot unedited.
- [ ] **Step 5:** Run the gate. In `yarn dev`, export the backpack as image, HTML and Markdown, and save, load and back up a build. Expected: same results as on `master`.
- [ ] **Step 6:** Commit (`refactor: move backpack, export and build logic into lib`).

### Task 6: Project library, caching, images and search

**Files:**
- Create: `app/lib/viewer/library/{projectList,projectFiles,localProject,cacheState,remote}.ts` (+ `projectList.test.ts`, `cacheState.test.ts`), `app/lib/viewer/cache/images.ts`, `app/lib/viewer/search/results.ts`
- Modify: `useViewerLibrary.ts`, `useImageCache.ts`, `useSearch.ts`

**Interfaces:**
- `projectList.ts`: `mergeProjectLists(local: ViewerProject[], remote: ViewerProject[]): ProjectListEntry[]`.
- `projectFiles.ts` (OPFS): `writeProjectFile(projectId, data: string)`, `readProjectFile(projectId): Promise<string>`, `removeProjectDir(projectId)`.
- `localProject.ts`: `buildLocalProjectEntry(data: Project, existing: ViewerProjectCache | undefined, projectId: string, now: Date): ViewerProjectCache`.
- `cacheState.ts`: `cacheKeys(options: CacheOptions | ClearOptions): string[]`, `mergeCachedItems(base: CacheItem[], added: CacheItem[]): CacheItem[]`, `pruneCachedItems(items, result: { deletedAllImages?: boolean; deletedCacheItems?: string[] }): CacheItem[]`, `hasActiveOperation(operations, projectId, key): boolean` (replaces `hasActiveOperation0`; `CacheOperation` moves to `lib/types/viewer/cache.ts`).
- `remote.ts`: `fetchLibrary(baseURL: string, fetch: <T>(url: string) => Promise<T>): Promise<LibraryData>`.
- `images.ts`: `readCachedImage(projectId, image): Promise<{ name: string; file: File } | null>`, `imageToDataUrl(image: { name: string; file: File }): Promise<string>`.
- `results.ts`: `toSearchResults(results: WorkerSearchResult[], lookups: { getRow; getObject; getObjectAddon }): SearchResult[]`; `SearchResult` moves to `lib/types/viewer/search.ts`.

- [ ] **Step 1:** Write the tests.

```ts
const p = (id: string, title = id) => ({ id, title, file_url: '' });

it('lists local, then cached by title, then remote in list order', () => {
  const result = mergeProjectLists(
    [p('l1', 'Z'), p('c1', 'B'), p('c2', 'A')],
    [p('r2'), p('c1', 'B'), p('r1'), p('c2', 'A')],
  );
  expect(result.map((e) => [e.id, e.source])).toEqual([
    ['l1', 'local'], ['c2', 'cached'], ['c1', 'cached'],
    ['r2', 'remote'], ['r1', 'remote'],
  ]);
});

const item = (rowId: string, count = 1) => ({ type: 'images.row' as const, rowId, count, size: 1 });

expect(cacheKeys({ images: true })).toEqual(['project', 'images']);
expect(cacheKeys({ project: false, images: ['r1'] })).toEqual(['images.r1']);
expect(mergeCachedItems([item('a'), item('b')], [item('b', 5)])).toEqual([item('a'), item('b', 5)]);
expect(pruneCachedItems([item('a'), item('b')], { deletedCacheItems: ['a'] })).toEqual([item('b')]);
expect(pruneCachedItems([item('a')], { deletedAllImages: true })).toEqual([]);
```

- [ ] **Step 2:** Run `yarn test`. Expected: FAIL, modules not found.
- [ ] **Step 3:** Extract the modules from the three composables and `setupLibrary`. Keep the worker subscriptions, operation list and cleanup timers in `useViewerLibrary`.
- [ ] **Step 4:** Run `yarn test`. Expected: PASS.
- [ ] **Step 5:** Run the gate. In `yarn dev`: load a remote project, load a local file, download for offline, delete some row images, clear the cache, search. Expected: same as on `master`.
- [ ] **Step 6:** Commit (`refactor: move library, cache and search logic into lib`).

### Task 7: Viewer components

**Files:**
- Create: `app/lib/viewer/{choiceView,addons}.ts`, `app/lib/viewer/library/imageStats.ts` (+ tests for each)
- Modify: `lib/viewer/builds.ts`, `lib/viewer/library/projectList.ts`, `ViewProjectObj.vue`, `CacheDialog.vue`, `ProjectMenu.vue`, `BuildCard.vue`, `ViewDetails.vue`
- Move within `app/components/viewer/`: `utils/{BackpackView,BackpackExportWrapper,ExportCode,ExportText,ImportCode}.vue` → `backpack/`; `utils/{ViewerSettings,DisplaySettings}.vue` → `settings/`; `utils/RowScores.vue` → `RowScores.vue`

**Interfaces:**
- `choiceView.ts`: `objectBackgroundColor(obj, row, projectStyling?): string`; `objectHeightClass(obj, row, opts: { width?: string; forceWidth?: string; allowOverflow?: boolean; showObjectOverflow?: boolean }): string | null`; `objectTemplateClass(template: string): string`; `hasDetails(obj): boolean` (text or addons not empty).
- `addons.ts`: `isAddonEnabled(addon, selectedIds: string[], points): boolean` (also used by `groupPackRows`).
- `imageStats.ts`: `countProjectImages(project: Project): { totalRows: number; totalImages: number }`; `sumCachedImages(items: CacheItem[]): { count: number; size: number }`; `selectionImageStats(rows: RowInfo[], items: CacheItem[]): { total: number; cached: number }`.
- `projectList.ts`: adds `filterProjects(projects, search: string)`, same type in and out.
- `builds.ts`: adds `matchBuild(project: ProjectFile, build: SavedBuildData): ProjectMatch`.

- [ ] **Step 1:** Write the tests.

```ts
// choiceView
expect(objectBackgroundColor({ isPrivateStyling: true, styling: {} } as any, {} as any)).toBe('transparent');
expect(objectBackgroundColor({} as any, { styling: { objectBgColorIsOn: true, objectBgColor: 'red' } } as any)).toBe('red');
expect(objectBackgroundColor({} as any, {} as any, { objectBgColorIsOn: true, objectBgColor: 'blue' } as any)).toBe('blue');
expect(objectTemplateClass('2')).toBe('obj-template-left');
expect(objectTemplateClass('9')).toBe('obj-template-top');
expect(objectHeightClass({} as any, {} as any, { width: 'col-md-4' })).toBe('mh-6');
expect(objectHeightClass({} as any, {} as any, { allowOverflow: true })).toBeNull();

// imageStats
const rows = [{ id: 'r1', totalImageCount: 3 }] as any;
expect(selectionImageStats(rows, [{ type: 'images.row', rowId: 'r1', count: 2, size: 9 }])).toEqual({ total: 3, cached: 2 });

// filterProjects: every space-separated term, ignoring case
expect(filterProjects([{ title: 'Magic School' }] as any, 'school MAG')).toHaveLength(1);

// matchBuild
const file = { projectId: '1', projectHash: 'h', projectName: 'n' } as any;
const build = (project: object) => ({ project }) as any;
expect(matchBuild(file, build({ projectId: '2', hash: 'h' }))).toBe(ProjectMatch.Hash);
expect(matchBuild(file, build({ projectId: '2', hash: 'x', name: 'n' }))).toBe(ProjectMatch.Name);
expect(matchBuild(file, build({ projectId: '2', hash: 'x', name: 'm' }))).toBe(ProjectMatch.None);
```

- [ ] **Step 2:** Run `yarn test`. Expected: FAIL, functions not found.
- [ ] **Step 3:** Implement from the component code and make the components call it. `isCompatible` still returns `false` with no project. `BuildCard`'s `buildCode` becomes `formatExportCode(build.selected, {})`. DOM measurement and the download button menu stay in the components. Markup and styles do not change.
- [ ] **Step 4:** Move the component files and update their imports.
- [ ] **Step 5:** Run `yarn test` (PASS) and the gate. In `yarn dev`, check choices with and without overflow, the three "object controls" settings, the cache dialog, project search and saved builds against `master`.
- [ ] **Step 6:** Commit (`refactor: thin out viewer components`).

### Task 8: Editor

**Files:**
- Create: `app/lib/editor/{tree,routing,screenStack,search}.ts` (+ tests)
- Move: `components/editor/screens/useScreenDispatch.ts`, `actions/useActionsDispatch.ts`, `modals/requirements/useAddConditionModal.ts`, `utils/useModalClient.ts` → `app/composables/editor/`
- Modify: `useProjectWriter.ts`, `useProjectMoveUtils.ts`, `useEditorRouting.ts`, `useChoiceSearch.ts`, `ChoiceCard.vue`, `OmniBar.vue`

**Interfaces:**
- `tree.ts`: `createObject(type: ObjectType, id: string): AnyObject`; `insertChild(children: Map<string, ChildObject[]>, parentId, childId): void`; `moveRelative(siblings: ChildObject[], objectId, offset): ChildObject[] | null`; `moveAbsolute(siblings, objectId, position): ChildObject[] | null` (both `null` when nothing moves; input not mutated).
- `routing.ts`: `HashState`, `parseHash(hash: string): HashState`, `buildHash(state): string`, `serializeScreen(screen): string`, `deserializeScreen(value): { type: string; objectId: string } | null`.
- `screenStack.ts`: `type StackSource = { objects: Map<string, AnyObject>; scores: Map<string, ProjectScore>; styles: ProjectStyles; media: ProjectMedia; getParents(id: string): string[] }`; `buildStackFromObjectId(source: StackSource, objectId: string, hint?: string): any[]`.
- `search.ts`: `searchChoices(objects: Iterable<AnyObject>, query: string, limit = 50): { choices: ChoiceObject[]; count: number }`.

- [ ] **Step 1:** Write the tests.

```ts
const kids = [{ id: 'a' }, { id: 'b' }];
expect(moveRelative(kids, 'a', 1)).toEqual([{ id: 'b' }, { id: 'a' }]);
expect(moveRelative(kids, 'a', -1)).toBeNull();
expect(moveAbsolute(kids, 'b', 0)).toEqual([{ id: 'b' }, { id: 'a' }]);
expect(kids).toEqual([{ id: 'a' }, { id: 'b' }]);

const state = { projectId: 3, root: 'content', screen: 'object:x' };
expect(parseHash(buildHash(state))).toEqual(state);
expect(serializeScreen({ type: 'edit-row', rowId: 'r' })).toBe('object:r');
expect(deserializeScreen('object')).toBeNull();

const source = { objects: new Map(), scores: new Map([['s', {}]]), styles: { rules: {} }, media: { images: {} }, getParents: () => [] } as any;
expect(buildStackFromObjectId(source, 's')).toEqual([{ type: 'edit-score', scoreId: 's' }]);
expect(buildStackFromObjectId(source, 'nope')).toEqual([]);

const choices = Array.from({ length: 60 }, (_, i) => ({ id: `c${i}`, name: 'Sword', type: ObjectType.choice }));
expect(searchChoices(choices as any, 'sword').choices).toHaveLength(50);
expect(searchChoices(choices as any, 'sword').count).toBe(60);
expect(searchChoices(choices as any, '').count).toBe(0);
```

- [ ] **Step 2:** Run `yarn test`. Expected: FAIL, modules not found.
- [ ] **Step 3:** Implement the modules. `insertChild` keeps today's behaviour exactly (it pushes onto `children.get(parentId) ?? []` without storing the new array) with a comment naming the bug.
- [ ] **Step 4:** Move the four composables. `ChoiceCard.vue`'s `moveUp`/`moveDown` become `useProjectMoveUtils().moveRelative(id, -1 | 1)`.
- [ ] **Step 5:** Run `yarn test` (PASS) and the gate. In `yarn dev`, import a project into the editor, navigate with the OmniBar, reload on a deep screen, move a choice and add a requirement.
- [ ] **Step 6:** Commit (`refactor: move editor logic into lib and composables`).

### Task 9: Docs

**Files:**
- Modify: `.claude/CLAUDE.md`, `docs/architecture.md`, `docs/getting-started.md`, `docs/feature-parity.md`, `docs/data-formats.md`, `docs/formats/*.md`

- [ ] **Step 1:** Describe the new layout. In `CLAUDE.md`, correct the claim that `useProjectStore` serves both viewer and editor, and name `useViewerProjectStore` for the viewer.
- [ ] **Step 2:** Run `grep -rnE "composables/(project|store|shared/tables|utils|conditions)|conditions\.ref|useViewerLibrary\.ts" .claude/CLAUDE.md docs --exclude-dir=superpowers --exclude-dir=reference`. Fix every stale path, then run it again. Expected: no output.
- [ ] **Step 3:** Run the gate, then commit (`docs: describe the new code layout`).
