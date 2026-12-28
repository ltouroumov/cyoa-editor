# Player Image Upload Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let viewer players put their own picture on `isImageUpload` choices, keep it in builds and share it in build codes.

**Architecture:** Pictures are a `Record<objId, string>` (data URL or http link) held in the viewer project store beside the selection, not inside `BuildState`, so selection rules never touch them. Rules, validation, sizing and code formats are plain functions in `app/lib/viewer`; only file decoding and canvas work use browser APIs.

**Tech Stack:** Nuxt / Vue 3 / TypeScript, Pinia, PrimeVue 4, Dexie, Vitest (node env, no DOM). No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-28-image-upload-design.md`

## Global Constraints

- Logic in `app/lib/viewer`; stores, composables and components only wrap it. `lib` never imports composables. Viewer and editor never import each other.
- The loaded project is never modified.
- Accepted picture values: `http(s)` links and `data:image/(png|jpeg|webp|gif);base64,` URLs. Anything else is ignored.
- A file is kept unchanged when its longest side is ≤ 1200 px and it is ≤ 500 KB (512000 bytes).
- Button labels: `Add picture`, `Change picture`; dialog action `Remove`; export toggle `Include uploaded pictures` (off by default).
- Run tests with `yarn test`, types with `yarn check`, lint with `yarn lint` (baseline: 2 errors, 36 warnings). Run prettier only on changed files.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

- A very wide or tall picture (10000×3) must shrink to sides of at least 1 px, not an empty canvas. (Task 1)
- A code or backup carrying `javascript:`, `data:text/html` or `data:image/svg+xml` values: ignored, rest of the build loads. (Tasks 1, 4)
- A saved build whose choice is no longer `isImageUpload` in the current project: its picture is dropped, choices load. (Task 2)
- A linked picture whose address contains commas survives the legacy code round trip. (Task 4)
- A phone photo with rotation metadata appears upright after shrinking (browser only: `imageOrientation: 'from-image'`). (Task 5)

---

### Task 1: Picture rules

**Files:**
- Create: `app/lib/viewer/pictures/values.ts`, `app/lib/viewer/pictures/shrink.ts`
- Modify: `app/lib/types/viewer/selection.ts`
- Test: `app/lib/viewer/pictures/values.test.ts`, `app/lib/viewer/pictures/shrink.test.ts`

**Interfaces:**
- Produces in `types/viewer/selection.ts`: `export type Pictures = Record<string, string>;`
- Produces in `values.ts`:
  - `isPictureValue(value: unknown): value is string`
  - `isFilePicture(value: string): boolean` (a data URL)
  - `readPictures(value: unknown): Pictures` (keeps entries passing `isPictureValue`; non-objects give `{}`)
  - `exportablePictures(pictures: Pictures, includeFiles: boolean): Pictures`
  - `displayedImage<T extends HasImage>(element: T, picture: string | undefined): T & { isPlayerPicture?: boolean }` — with a picture, a copy with `image: picture`, `imageSourceTooltip: ''`, `isPlayerPicture: true`; else `element` itself
- Produces in `shrink.ts`:
  - `MAX_SIDE = 1200`, `MAX_BYTES = 512_000`, `ACCEPTED_TYPES: string[]` (png, jpeg, webp, gif)
  - `shrinkPlan(width: number, height: number, bytes: number): { width: number; height: number } | null` (`null` = keep the file)
  - `encodePicture(toDataURL: (type: string, quality?: number) => string, sourceType: string): string`

- [ ] **Step 1: Write the failing tests**

```ts
// values.test.ts
it('accepts links and raster data URLs only', () => {
  for (const ok of ['https://x/a.png', 'HTTP://x/a', 'data:image/png;base64,AAAA', 'data:image/webp;base64,AA+/=='])
    expect(isPictureValue(ok)).toBe(true);
  for (const bad of ['', 'a.png', 'javascript:alert(1)', 'data:text/html;base64,AA', 'data:image/svg+xml;base64,AA', 'data:image/png,AA', 5, null])
    expect(isPictureValue(bad)).toBe(false);
});
it('reads only the valid entries', () => {
  expect(readPictures({ a: 'https://x/a', b: 'javascript:1' })).toEqual({ a: 'https://x/a' });
  expect(readPictures('nope')).toEqual({});
  expect(readPictures(['https://x/a'])).toEqual({});
});
it('leaves files out unless asked', () => {
  const all = { a: 'https://x/a', b: 'data:image/png;base64,AA' };
  expect(exportablePictures(all, false)).toEqual({ a: 'https://x/a' });
  expect(exportablePictures(all, true)).toEqual(all);
});
it('shows the player picture without the author tooltip', () => {
  const obj = { image: 'own.png', imageSourceTooltip: 'by X' };
  expect(displayedImage(obj, undefined)).toBe(obj);
  expect(displayedImage(obj, 'https://x/a')).toEqual({ image: 'https://x/a', imageSourceTooltip: '', isPlayerPicture: true });
});

// shrink.test.ts
it('keeps a small file', () => expect(shrinkPlan(1200, 800, 512_000)).toBeNull());
it('scales the longest side to 1200', () => {
  expect(shrinkPlan(2400, 1200, 10)).toEqual({ width: 1200, height: 600 });
  expect(shrinkPlan(600, 3000, 10)).toEqual({ width: 240, height: 1200 });
});
it('re-encodes a heavy file at its own size', () =>
  expect(shrinkPlan(800, 600, 512_001)).toEqual({ width: 800, height: 600 }));
it('never produces an empty side', () =>
  expect(shrinkPlan(10000, 3, 10)).toEqual({ width: 1200, height: 1 }));
it('prefers WebP, then PNG for a PNG source, else JPEG', () => {
  const webp = (type: string) => `data:${type};base64,x`;
  const noWebp = (type: string) => `data:${type === 'image/webp' ? 'image/png' : type};base64,x`;
  expect(encodePicture(webp, 'image/png')).toMatch(/^data:image\/webp/);
  expect(encodePicture(noWebp, 'image/png')).toMatch(/^data:image\/png/);
  expect(encodePicture(noWebp, 'image/gif')).toMatch(/^data:image\/jpeg/);
});
```

- [ ] **Step 2: Run** `yarn test lib/viewer/pictures` — Expected: FAIL, modules not found.
- [ ] **Step 3: Implement both files.** Lossy encodings use quality `0.85`.
- [ ] **Step 4: Run** `yarn test lib/viewer/pictures` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(viewer): add player picture rules`

### Task 2: Store state and selection

**Files:**
- Create: `app/lib/viewer/pictures/select.ts`
- Modify: `app/composables/viewer/useViewerProjectStore.ts`
- Test: `app/composables/viewer/pictures.test.ts`

**Interfaces:**
- Consumes: `Pictures`, `readPictures`, `isPictureValue`; existing `applySelection`, `buildConditions`, `computePointTotals(lookup, selected, buttons)`.
- Produces in `select.ts`: `selectForPicture(lookup: ProjectLookup, current: BuildState, objId: string): BuildState | null` — `null` when nothing should change: already selected, `isNotSelectable`, info row, `cleanACtivatedOnSelect`, requirements unmet, blocked by `applySelection`, or the result would drop any selected choice, variable or amount.
- Produces on the store:
  - `pictures: Ref<Pictures>` (also through `useViewerProjectRefs`)
  - `setPicture(objId: string, picture: string): boolean` — `false` when the choice is not `isImageUpload`, the value is not accepted or its requirements are unmet
  - `removePicture(objId: string): void`
  - `loadSelection(selections, state: ButtonState & { pictures?: Pictures })`
  - `hasChoices` is also true when there is any picture

- [ ] **Step 1: Write the failing tests** in `pictures.test.ts` (same Pinia and `vi.stubGlobal` setup as `useViewerProjectStore.test.ts`). Extend `makeProject()` with a row `up` holding upload choices `u` (plain), `uq` (score `q` 20, below zero), `ux` (`cleanACtivatedOnSelect`), `ur` (requires `a`), `um` (`isSelectableMultiple`); a row `one` (`allowedChoices: 1`) with `o1` (plain) and `ou` (upload); an info row with upload `ui`. Let `P = 'https://x/a.png'`.

```ts
it('adds a picture and selects the choice', () => {
  expect(store.setPicture('u', P)).toBe(true);
  expect(store.pictures).toEqual({ u: P });
  expect(store.selected).toEqual({ u: 1 });
  expect(store.buildModified).toBe(true);
});
it('selects a multiple choice once', () => { store.setPicture('um', P); expect(store.selected).toEqual({ um: 1 }); });
it.each(['uq', 'ui'])('keeps the picture of %s without selecting it', (id) => {
  expect(store.setPicture(id, P)).toBe(true);
  expect(store.selected).toEqual({});
});
it('takes nothing away', () => {
  store.setSelected('o1', true);
  store.setPicture('ou', P);
  store.setPicture('ux', P);
  expect(store.selected).toEqual({ o1: 1 });
  expect(Object.keys(store.pictures)).toEqual(['ou', 'ux']);
});
it('refuses unmet requirements, other choices and bad values', () => {
  expect(store.setPicture('ur', P)).toBe(false);
  expect(store.setPicture('a', P)).toBe(false);
  expect(store.setPicture('u', 'javascript:1')).toBe(false);
  expect(store.pictures).toEqual({});
});
it('keeps the picture through deselection and removal keeps the selection', () => {
  store.setPicture('u', P);
  store.setSelected('u', false);
  expect(store.pictures).toEqual({ u: P });
  store.setSelected('u', true);
  store.removePicture('u');
  expect(store.selected).toEqual({ u: 1 });
  expect(store.pictures).toEqual({});
});
it('keeps pictures when a choice wipes the build, not on reset or project change', () => {
  store.setPicture('u', P);
  store.setSelected('k', true);
  expect(store.pictures).toEqual({ u: P });
  store.clearChoices();
  expect(store.pictures).toEqual({});
  store.setPicture('u', P);
  store.unloadProject();
  expect(store.pictures).toEqual({});
});
it('counts a lone picture as a choice', () => { store.setPicture('ui', P); expect(store.hasChoices).toBe(true); });
it('replaces pictures on load, dropping those of choices that take none', () => {
  store.setPicture('u', P);
  store.loadSelection({ a: 1 }, { variables: [], amounts: {}, pictures: { a: P, um: P, gone: P } });
  expect(store.selected).toEqual({ a: 1 });
  expect(store.pictures).toEqual({ um: P });
});
```

- [ ] **Step 2: Run** `yarn test composables/viewer/pictures` — Expected: FAIL, `setPicture` is not a function.
- [ ] **Step 3: Implement.** `resetBuildState` clears `pictures`; `setBuildState` does not. Assign `pictures.value` a new object on every change.
- [ ] **Step 4: Run** `yarn test composables/viewer` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(viewer): hold player pictures in the build`

### Task 3: Saved builds

**Files:**
- Modify: `app/lib/shared/tables/viewer_builds.ts`, `app/composables/viewer/useBuildLibrary.ts`
- Test: `app/composables/viewer/useBuildLibrary.test.ts`

**Interfaces:**
- Consumes: `store.pictures`, `loadSelection(..., { pictures })`.
- Produces: `SavedBuildData.pictures?: Pictures`.

- [ ] **Step 1: Write the failing test.** Add `makeProject().data.rows[0].objects[1].isImageUpload = true` (choice `b`) for the loaded file.

```ts
it('saves, restores and updates pictures', async () => {
  store.setPicture('b', 'https://x/a.png');
  const library = useBuildLibrary();
  const build = await library.saveBuild('mine');
  expect(build.pictures).toEqual({ b: 'https://x/a.png' });

  store.clearChoices();
  library.loadBuild(build);
  expect(store.pictures).toEqual({ b: 'https://x/a.png' });
  expect(store.buildModified).toBe(false);

  store.setPicture('b', 'https://x/c.png');
  expect(await library.saveLoadedBuild()).toBe('saved');
  expect(builds.get(build.id).pictures).toEqual({ b: 'https://x/c.png' });
});
```

- [ ] **Step 2: Run** `yarn test useBuildLibrary` — Expected: FAIL, `build.pictures` undefined.
- [ ] **Step 3: Implement** in `saveBuild`, `updateBuild` (`$choices`) and `loadBuild` (`build.pictures ?? {}`), cloning as the other fields do.
- [ ] **Step 4: Run** `yarn test useBuildLibrary` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(viewer): keep pictures in saved builds`

### Task 4: Build codes

**Files:**
- Modify: `app/lib/viewer/export.ts`, `app/lib/viewer/importCode.ts`, `app/composables/viewer/useBackpackExport.ts`, `app/components/viewer/backpack/ExportCode.vue`
- Test: `app/lib/viewer/exportPictures.test.ts`; update the expected objects in `useBackpackImport.test.ts`

**Interfaces:**
- Consumes: `readPictures`, `exportablePictures`, `isFilePicture`.
- Produces:
  - `formatExportCode(selected, buildNotes, buttons?, pictures: Pictures = {})`
  - `formatLegacyExportCode(selected, getObject, variables?, pictures: Pictures = {})`
  - `ImportResult.pictures: Pictures` (always present)
  - `createExportCode({ legacy, includeFiles })`, and `hasFilePictures: ComputedRef<boolean>` from `useBackpackExport()`
- Both formatters write whatever pictures they are given; callers filter with `exportablePictures`.
- `ImportCode.vue` needs no change: it already passes the whole result to `loadSelection`.

- [ ] **Step 1: Write the failing tests.** `getObject` returns `{ isImageUpload: true }` for `u`, `v`; `{ isImageUpload: true, isSelectableMultiple: true }` for `um`; `{}` for `a`. `F = 'data:image/png;base64,iVBOR+/w=='`, `L = 'https://x/a,b,c.png'`.

```ts
it('writes upload choices the way the legacy viewer reads them', () => {
  expect(formatLegacyExportCode({ a: 1, u: 1, v: 1, um: 2 }, getObject, [], { u: F, um: F }))
    .toBe('a,u/IMG#data:image/png;base64/CHAR#iVBOR+/w==,v/IMG#,um/ON#2');
});
it('leaves a picture on an unselected choice out of a legacy code', () =>
  expect(formatLegacyExportCode({ a: 1 }, getObject, [], { u: L })).toBe('a'));
it('round-trips a legacy code, commas in a link included', () => {
  const code = formatLegacyExportCode({ a: 1, u: 1, v: 1 }, getObject, [], { u: L });
  expect(parseImportCode(code)).toMatchObject({ selections: { a: 1, u: 1, v: 1 }, pictures: { u: L } });
});
it('round-trips the new format, unselected pictures and a picture-only code included', () => {
  expect(parseImportCode(formatExportCode({ a: 1 }, {}, undefined, { u: F })))
    .toMatchObject({ selections: { a: 1 }, pictures: { u: F } });
  expect(parseImportCode(formatExportCode({}, {}, undefined, { u: L })))
    .toMatchObject({ selections: {}, pictures: { u: L } });
});
it('ignores unsafe and damaged pictures', () => {
  expect(parseImportCode('a,u/IMG#javascript:alert(1)'))
    .toMatchObject({ selections: { a: 1, u: 1 }, pictures: {} });
  expect(parseImportCode('a;images=%%%')).toMatchObject({ selections: { a: 1 }, pictures: {} });
});
```

- [ ] **Step 2: Run** `yarn test exportPictures` — Expected: FAIL (fourth argument ignored, `pictures` undefined).
- [ ] **Step 3: Implement.** In `parseImportCode`, take `<id>/IMG#<rest>` entries out of the comma list before the legacy shape test (as variables are), turn `/CHAR#` back into commas, and treat a code with any such entry and otherwise legacy-shaped parts as legacy. The new format gains an `images=` section written like `variables=`.
- [ ] **Step 4: Wire the composable and panel.** `createExportCode` passes `exportablePictures(pictures, includeFiles)`; `ExportCode.vue` shows the toggle only when `hasFilePictures`.
- [ ] **Step 5: Run** `yarn test` — Expected: PASS.
- [ ] **Step 6: Commit** `feat(viewer): carry pictures in build codes`

### Task 5: Button, dialog and display

**Files:**
- Create: `app/lib/viewer/pictures/readFile.ts`, `app/components/viewer/PictureButton.vue`, `app/components/viewer/PictureDialog.vue`, `docs/samples/pictures-test.json`
- Modify: `app/components/viewer/ViewProjectObj.vue`, `ViewProjectRow.vue`, `details/ViewDetails.vue`, `app/composables/viewer/useImageCache.ts`, `docs/feature-parity.md`
- Test: `app/composables/viewer/useImageCache.test.ts`

**Interfaces:**
- Consumes: `setPicture`, `removePicture`, `pictures`, `displayedImage`, `shrinkPlan`, `encodePicture`, `ACCEPTED_TYPES`, `isUrl`.
- Produces: `readPictureFile(file: File): Promise<string>` (throws on a type outside `ACCEPTED_TYPES` or an undecodable file); `ViewProjectObj` prop `pictureControls?: boolean`.

- [ ] **Step 1: Write the failing test:** with a local cached project and `readCachedImage` mocked, `loadImageSrc({ image: 'https://x/a.png', isPlayerPicture: true })` returns the link and never calls `readCachedImage`; with `hideRemoteImages` on it returns `null`; a data URL is returned as is.
- [ ] **Step 2: Run** `yarn test useImageCache` — Expected: FAIL, `readCachedImage` was called.
- [ ] **Step 3: Skip the offline cache for player pictures** in `loadImageSrc`. Run again — Expected: PASS.
- [ ] **Step 4: Implement `readPictureFile`** with `createImageBitmap(file, { imageOrientation: 'from-image' })`, a canvas, `shrinkPlan` and `encodePicture`; a kept file is read with `FileReader.readAsDataURL`.
- [ ] **Step 5: Implement the dialog and button.** PrimeVue `Dialog`: file input (`accept` = `ACCEPTED_TYPES`), link field accepting `isUrl` values, preview, `Remove`, an error line for a refused file. The button sits in `.obj-header`, stops click propagation, is disabled when the choice's requirements are unmet, and reads `Add picture` / `Change picture`. `ViewProjectRow` passes `picture-controls` to its `ViewProjectObj`.
- [ ] **Step 6: Show the picture** through `displayedImage` in `ViewProjectObj` (`hasImage` and `ViewImage`) and in `ViewDetails` (main tab).
- [ ] **Step 7: Sample and docs.** `pictures-test.json` (`$projectId: sample-pictures`), modelled on `buttons-test.json`: a free upload choice, one costing points, one with a requirement, a one-choice row with an upload choice, one with `template: 2`, and a backpack row. In `feature-parity.md` mark the player image-upload row viewer `[Done]` and raise the viewer count by one.
- [ ] **Step 8: Check** `yarn test`, `yarn check`, `yarn lint` — Expected: all pass, lint at baseline.
- [ ] **Step 9: Browser check** on the dev server at :3000 with the sample: add a large PNG (shrunk, stays transparent), a link, a GIF under the limit; button does not toggle the card; disabled with unmet requirement; backpack and details show the picture; saved build and both code formats restore it; toggle off leaves files out; 500 px wide without overflow; no console errors.
- [ ] **Step 10: Commit** `feat(viewer): let players add pictures to choices`
