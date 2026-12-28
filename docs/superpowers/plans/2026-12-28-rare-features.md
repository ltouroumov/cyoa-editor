# Remaining Viewer Features Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add object buttons, point-type counters, result rows and project download to the viewer.

**Architecture:** Rules are plain functions in `app/lib/viewer`; the store and `useObject` call them; components only render. Counter totals are derived from the selection, so no new state or build-code field.

**Tech Stack:** Nuxt / Vue 3 / TypeScript, Pinia, PrimeVue 4, Vitest (node env, no DOM).

**Spec:** `docs/superpowers/specs/2026-12-28-rare-features-design.md`

## Global Constraints

- Viewer only; nothing under `editor/`. `lib` never imports composables.
- No new dependencies.
- The menu tab keeps the name **Save / Load**; button copy is `Download project (.json)`.
- Gates: `yarn test` all pass, `yarn check` exit 0, `yarn lint` at 38 problems (2 errors, 36 warnings). Run prettier on changed files only.
- Commits end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

- A pick pruned by a requirement or a reset choice: the point-type total drops with it, with no leftover count.
- A project with `multipleScoreId` set but naming no point type, or `isMultipleUseVariable` on: behaves exactly as before.
- Removing a pick from inside a result row while the row list is showing: the card disappears, others stay.
- A result row with no picks, or a `resultGroupId` matching nothing: heading only, no error or skeleton.
- A choice shown twice (source row and result row): private styling and the details view still work for both.

---

### Task 1: Object buttons are not clickable

**Files:**
- Modify: `app/lib/viewer/choiceView.ts`, `app/lib/types/v1/index.ts` (add `isButtonObject?: boolean` to `ProjectObj`)
- Modify: `app/composables/viewer/useObject.ts`, `app/lib/viewer/buttons/press.ts`, `app/lib/viewer/pictures/select.ts`, `app/components/viewer/ViewProjectObj.vue`, `app/components/viewer/details/MainDetails.vue`
- Test: `app/lib/viewer/choiceView.test.ts`, `app/lib/viewer/buttons/press.test.ts`

**Interfaces:**
- Produces: `isUnclickable(obj: ProjectObj): boolean` in `choiceView.ts` (`isNotSelectable || isButtonObject === true`).

- [ ] **Step 1: Write failing tests**: `isUnclickable` is true for `{isNotSelectable: true}` and `{isButtonObject: true}`, false for `{}`; in `press.test.ts`, a roll row whose only choice has `isButtonObject: true` is disabled (`isButtonDisabled` returns true).
- [ ] **Step 2:** `yarn test choiceView press` — expect the new tests to fail.
- [ ] **Step 3:** Add `isUnclickable` and use it at every `obj.isNotSelectable` read in the five files above.
- [ ] **Step 4:** `yarn test` — all pass.
- [ ] **Step 5:** Commit `feat(viewer): make object buttons unclickable`.

### Task 2: Point-type counters

**Files:**
- Create: `app/lib/viewer/points/counter.ts`
- Modify: `app/lib/viewer/points/totals.ts`, `app/lib/viewer/selection/select.ts`, `app/composables/viewer/useViewerProjectStore.ts`, `app/composables/viewer/useObject.ts`, `app/components/viewer/ProjectObjMulti.vue`, `app/lib/viewer/buttons/press.ts`, `app/lib/types/v1/index.ts` (add `isMultipleUseVariable?: boolean`)
- Test: `app/lib/viewer/points/counter.test.ts`, `app/composables/viewer/counters.test.ts`

**Interfaces:**
- Produces, in `counter.ts`:
  - `counterPointType(lookup: ProjectLookup, obj: ProjectObj): string | null` — the point type id when `isSelectableMultiple`, not `isMultipleUseVariable`, and `multipleScoreId` names an existing point type.
  - `counterSums(lookup: ProjectLookup, selected: Selections): Record<string, number>` — pick counts summed per counter point type.
  - `nextAmount(lookup: ProjectLookup, state: BuildState, obj: ProjectObj, by: number): number` — the choice's count after adding `by` (negative to remove). Without a counter: `incrementAmount` / `decrementAmount`. With one: `by` is limited so that the point total from `computePointTotals` does not pass `numMultipleTimesPluss` (adding) or `numMultipleTimesMinus` (removing); never moves the wrong way.
- Consumes: `startingSums` in `totals.ts` gains a `selected: Selections` parameter and adds `counterSums`.

- [ ] **Step 1: Write failing tests.** Fixture: `makeProject()` plus point type `{id:'c', startingSum:0, activatedId:''}` and a row holding `x`, `y` (`isSelectableMultiple`, `multipleScoreId:'c'`, min `'0'`, max `'3'`, scores `p` `'1'`), `own` (same but `isMultipleUseVariable: true`), `need` (requires points `c >= 2`, term shape as in `conditions.test.ts`).
  - `computePointTotals(lookup, {x:2, y:1})` gives `c === 3` and `p === 7`.
  - `{own: 2}` leaves `c === 0`; a `multipleScoreId: 'nope'` choice gives `counterPointType === null`.
  - Store: three `incSelected('x')` then `incSelected('y')` → `selected` is `{x:3}`.
  - Store: `incSelected('x')`, `incSelected('x', 5)` → `x === 3`.
  - Store: with `x:1`, `decSelected('x')` removes it and `c === 0`.
  - `startingSum: 2`, max 3: first add gives `c === 3`, a second choice is refused.
  - min `'1'`, one pick: `decSelected` keeps it.
  - `applySelection(lookup, empty, {x:2, y:2}, true)` keeps both counts (import is not limited).
  - `formatLegacyExportCode` then `parseImportCode` of `{x:2}` gives back `{x:2}`.
  - `need` is dropped by `applySelection` when `x` is deselected.
  - A roll row with `x` when `c` is at 3 is disabled.
- [ ] **Step 2:** `yarn test counter` — expect failures (module missing).
- [ ] **Step 3:** Implement `counter.ts` and the `totals.ts` change.
- [ ] **Step 4:** In `applySelection`, return `null` for an interactive select (`typeof target === 'string'`) that newly adds a counter choice whose total is already `>= max` before adding. In `press.ts`, count counter choices as refusable (`canBeRefused`). In the store, `incSelected` / `decSelected` use `nextAmount` for already-selected choices.
- [ ] **Step 5:** `useObject` returns `canIncrement` and `canDecrement` (from `nextAmount`); `ProjectObjMulti.vue` dims its buttons with them in place of the min/max comparisons. The number shown stays the choice's own count.
- [ ] **Step 6:** `yarn test` — all pass; `yarn check` exit 0.
- [ ] **Step 7:** Commit `feat(viewer): count multiple choices in a point type`.

### Task 3: Result rows

**Files:**
- Create: `app/lib/viewer/resultRow.ts`
- Modify: `app/components/viewer/ViewProjectRow.vue`, `app/lib/types/v1/index.ts` (add `resultShowRowTitle?: boolean`)
- Test: `app/lib/viewer/resultRow.test.ts`

**Interfaces:**
- Produces: `resultChoices(rows: ProjectRow[], selected: Selections, resultRow: ProjectRow): { obj: ProjectObj; row: ProjectRow }[]` — `row` is the source row.

- [ ] **Step 1: Write failing tests**: picks come in project order whatever the selection order; `resultGroupId: ''` lists all; a filter matches a choice's `groups[].id`; a filter matches the source row's `resultGroupId`; a filter matching nothing gives `[]`; unselected and unknown ids are absent.
- [ ] **Step 2:** `yarn test resultRow` — expect failure (module missing).
- [ ] **Step 3:** Implement `resultChoices`.
- [ ] **Step 4:** In `ViewProjectRow.vue`, when `row.isResultRow`, replace the `CollectionLoader` with a plain `v-for` over `resultChoices` (the loader never drops removed items), in the same wrapper classes. Each card is a `ViewProjectObj` with `:row="row"`, the template override, and no `picture-controls`. With `resultShowRowTitle`, render the source title (`RichText`) above the card inside the same sized column (`getSizeClasses(obj, row)` on the wrapper, `force-width="col-12"` on the card).
- [ ] **Step 5:** `yarn test` and `yarn check` pass.
- [ ] **Step 6:** Commit `feat(viewer): show picks in result rows`.

### Task 4: Project download, sample and docs

**Files:**
- Create: `app/lib/viewer/projectDownload.ts`, `app/components/viewer/DownloadProject.vue`, `docs/samples/rare-features-test.json`
- Modify: `app/components/viewer/modal/MenuModal.vue`, `docs/feature-parity.md`
- Test: `app/lib/viewer/projectDownload.test.ts`

**Interfaces:**
- Produces: `projectDownloadName(file: ProjectFile): string` and `serializeProject(file: ProjectFile): string` (`JSON.stringify(file.data)`).
- Name rule: last path segment of `fileName` (query stripped) if it ends `.json` and is not `project.json`; else `projectName` with HTML tags and `\/:*?"<>|` removed, trimmed, plus `.json`; else `project.json`.

- [ ] **Step 1: Write failing tests**: `fileName 'My CYOA.json'` → `My CYOA.json`; `'https://x/y/project.json'` with `projectName '<b>Magic/School</b>'` → `MagicSchool.json`; empty both → `project.json`; `JSON.parse(serializeProject(file))` equals `file.data`.
- [ ] **Step 2:** `yarn test projectDownload` — expect failure.
- [ ] **Step 3:** Implement; `DownloadProject.vue` is one outlined `Button` calling `downloadBlob` (`~/lib/shared/download`) with an `application/json` blob, hidden unless a project is loaded. Place it after `ExportText` in the Save / Load panel with the same divider.
- [ ] **Step 4:** `yarn test` passes.
- [ ] **Step 5:** Write `docs/samples/rare-features-test.json` (`$projectId: sample-rare`, shaped like `pictures-test.json`): two counter choices on one point type, one object button, groups, a result row for all picks and one filtered with `resultShowRowTitle`.
- [ ] **Step 6:** Check in the browser on http://localhost:3000/ (user's dev server; do not restart it): shared cap; score bar follows; object button does nothing; both result rows add and lose cards; multiple controls inside a result row; downloaded file loads again.
- [ ] **Step 7:** In `docs/feature-parity.md` mark result rows, object button, own-counter multi-select (note both modes) and project export done for the viewer; mark stats, page image and ID list `[Deferred]` for the viewer with the reason (not needed; search is enough); recompute the category and overall counters.
- [ ] **Step 8:** `yarn check` exit 0, lint at baseline. Commit `feat(viewer): download the loaded project`.
