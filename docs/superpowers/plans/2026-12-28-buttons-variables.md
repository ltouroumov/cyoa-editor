# Button Rows and Variables Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Button rows work in the viewer: random rolls, variable toggles and point rolls, carried by saved builds and build codes.

**Architecture:** Variables and rolled amounts are state beside the selection (`BuildState`). Pure rules live in `lib/viewer`; active variable ids join selected ids only where requirements are evaluated, and rolled amounts join point types' starting sums.

**Tech Stack:** Nuxt, Vue 3, Pinia, PrimeVue 4, Ramda, Vitest (node environment, no DOM).

**Spec:** `docs/superpowers/specs/2026-12-28-buttons-variables-design.md`

## Global Constraints

- Logic in `app/lib`; composables and stores only wrap it. `lib` never imports composables. Viewer code never imports editor code.
- Project files are not validated: every new field may be missing, `null`, a number or a string.
- Run `yarn test`, `yarn check` and `yarn lint` from the repo root. Lint baseline: 2 errors (`EditorMenuBar.vue`, `vitest.config.ts`) and 36 warnings; add none.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

- A variable id that equals a choice id: the choice wins (Task 1, `variableIds`).
- A roll row whose choices require each other: later draws of the same press see earlier picks (Task 3).
- A saved build made before this change loads with every variable off and no amounts (Task 4).
- A code naming a variable or row the project does not have is ignored, not fatal (Task 4).
- `buttonRandomNumber` / `randomWeight` / `randomMin` as strings, blank or garbage (Tasks 1 and 3).

---

### Task 1: Data fields and button basics

**Files:**
- Modify: `app/lib/types/v1/index.ts`, `app/lib/types/v1/styles.ts`, `app/lib/import/schema/v1-format.ts`, `app/lib/types/viewer/selection.ts`, `app/lib/viewer/testing/fixtureProject.ts`
- Create: `app/lib/viewer/buttons/rules.ts`
- Test: `app/lib/viewer/buttons/rules.test.ts`

**Interfaces — Produces:**
- Optional fields: row `buttonText?, buttonId?, buttonType?: boolean, buttonRandom?, buttonRandomNumber?: number|string, isWeightedRandom?, onlyIfNoChoices?, onlyUnselectedChoices?, buttonTypeRadio?: string, btnPointAddon?, pointTypeRandom?: string, randomMin?, randomMax?: number|string`; choice `randomWeight?: number|string`; `Project.variables?`, `Variable.isTrue?`; `RowStyles.rowButtonXPadding?, rowButtonYPadding?: number`. Each optional in zod too.
- `lib/types/viewer/selection.ts`: `type ButtonState = { variables: string[]; amounts: Record<string, number> }` (amounts keyed by row id), `type BuildState = ButtonState & { selected: Selections }`.
- `rules.ts`:
  - `buttonKind(row: ProjectRow): 'points' | 'roll' | 'variable'`
  - `variableIds(data: Pick<Project, 'rows' | 'variables'>): string[]` — declared ids ∪ `buttonId` of variable buttons, minus ids of choices, unique
  - `variableLabel(rows: ProjectRow[], id: string): string | undefined` — `buttonText` of the first variable button with that `buttonId`
  - `drawCount(row): number`, `choiceWeight(obj): number`, `rollRange(row): [number, number]`
  - `emptyButtonState(): ButtonState`
- `fixtureProject.ts`: `makeLookup(project: ProjectFile): ProjectLookup`, built with `lib/viewer/projectIndex`.

- [ ] **Step 1: Write the failing test**

```ts
const r = (extra: object) => ({ objects: [], ...extra }) as unknown as ProjectRow;

describe('button rules', () => {
  it('tells the kinds apart', () => {
    expect(buttonKind(r({ buttonTypeRadio: 'sumaddon', btnPointAddon: true, buttonRandom: true }))).toBe('points');
    expect(buttonKind(r({ buttonTypeRadio: 'sumaddon', buttonRandom: true }))).toBe('roll');
    expect(buttonKind(r({ buttonId: 'v' }))).toBe('variable');
  });
  it('collects variable ids, leaving out choice ids', () => {
    const rows = [
      r({ isButtonRow: true, buttonId: 'v2', objects: [{ id: 'v1' }] }),
      r({ isButtonRow: true, buttonRandom: true, buttonId: 'roll' }),
      r({ buttonId: 'plainrow' }),
    ];
    expect(variableIds({ rows, variables: [{ id: 'v1' }, { id: 'v3' }] })).toEqual(['v3', 'v2']);
    expect(variableIds({ rows: [] })).toEqual([]);
  });
  it('names a variable after its first button', () => {
    const rows = [r({ isButtonRow: true, buttonId: 'v', buttonText: 'Hard' }), r({ isButtonRow: true, buttonId: 'v', buttonText: 'Other' })];
    expect(variableLabel(rows, 'v')).toBe('Hard');
    expect(variableLabel(rows, 'x')).toBeUndefined();
  });
  it.each([[undefined, 1], ['', 1], ['abc', 1], ['3', 3], [2, 2], [0, 0], ['-1', 0]])('draws %s → %s', (v, n) => {
    expect(drawCount(r({ buttonRandomNumber: v }))).toBe(n);
  });
  it.each([[undefined, 100], ['', 100], ['x', 100], ['300', 300], [0, 0], [-5, 0]])('weighs %s → %s', (v, n) => {
    expect(choiceWeight({ randomWeight: v } as unknown as ProjectObj)).toBe(n);
  });
  it('reads a range, swapping and defaulting to 0', () => {
    expect(rollRange(r({ randomMin: '5', randomMax: 2 }))).toEqual([2, 5]);
    expect(rollRange(r({ randomMax: '4' }))).toEqual([0, 4]);
    expect(rollRange(r({ randomMin: 'x', randomMax: null }))).toEqual([0, 0]);
  });
});
```

- [ ] **Step 2:** `yarn test rules` → FAIL, module not found.
- [ ] **Step 3:** Add the types, schema fields, fixture helper and `rules.ts`. Only rows with `isButtonRow` count as buttons in `variableIds` and `variableLabel`.
- [ ] **Step 4:** `yarn test && yarn check` → all pass, 0 type errors.
- [ ] **Step 5:** Commit `feat(viewer): add button row fields and rules`.

### Task 2: Variables and amounts in the selection pipeline

**Files:**
- Modify: `app/lib/viewer/points/totals.ts`, `app/lib/viewer/selection/select.ts`, `app/composables/viewer/useViewerProjectStore.ts`, `app/composables/viewer/usePoints.ts`
- Test: `app/composables/viewer/useViewerProjectStore.test.ts`

**Interfaces — Consumes:** Task 1 types and `variableIds`, `buttonKind`.
**Produces:**
- `computeSelectionScores(lookup, selected, globalSelected?, buttons?: ButtonState)`, `computePointTotals(lookup, selected, buttons?)`: variables count in score and `activatedId` checks; `amounts[rowId]` is added to the starting sum of that row's `pointTypeRandom`.
- `applySelection(lookup, current: BuildState, target, isSelected, clearChoices?): BuildState | null` — requirement pruning and the below-zero check see variables and amounts; an interactive `cleanACtivatedOnSelect` empties all three before pruning.
- `applyButtonState(lookup, selected: Selections, next: ButtonState): BuildState` — `next` plus the selection pruned against it. No row limits, no below-zero block.
- Store: `variables: Ref<string[]>`, `amounts: Ref<Record<string, number>>`, `buttons: ComputedRef<ButtonState>`, `activeIds: ComputedRef<string[]>` (selected ids then variables), `hasChoices: ComputedRef<boolean>` (any of the three non-empty), `setButtons(next: ButtonState)`, `loadSelection(selected: Selections, buttons?: ButtonState)` (replaces everything; drops unknown variable ids and amounts for rows that are not point buttons), `clearChoices()`.
- `usePoints()` totals and `computePointsForSelection` include `store.buttons`.

- [ ] **Step 1: Write the failing tests** (add to the existing describe; `beforeEach` gains `store.store.file.data.rows.push(...)` on the fresh `makeProject()`)

```ts
// rows: r3 = [obj('n', { requireds: [{ type: 'id', required: true, reqId: 'v1', requireds: [] }] })]
//       vb = { isButtonRow: true, buttonId: 'v1', buttonType: true }
//       pb = { isButtonRow: true, buttonTypeRadio: 'sumaddon', btnPointAddon: true, pointTypeRandom: 'p' }
const on = { variables: ['v1'], amounts: {} };

it('lets a variable satisfy a requirement and prunes when it goes off', () => {
  select('n');
  expect(store.selected).toEqual({});
  store.setButtons(on);
  select('n');
  expect(store.selected).toEqual({ n: 1 });
  expect(store.activeIds).toEqual(['n', 'v1']);
  store.setButtons({ variables: [], amounts: {} });
  expect(store.selected).toEqual({});
});
it('adds rolled amounts to the point total', () => {
  store.setButtons({ variables: [], amounts: { pb: 4 } });
  expect(usePoints().points.value.p).toBe(14);
  expect(store.hasChoices).toBe(true);
  expect(store.buildModified).toBe(true);
});
it('resets variables and amounts on a cleaning choice', () => {
  store.setButtons({ variables: ['v1'], amounts: { pb: 4 } });
  select('k');
  expect([store.variables, store.amounts]).toEqual([[], {}]);
});
it('loads a selection together with its variables', () => {
  store.loadSelection({ n: 1 }, { variables: ['v1', 'nope'], amounts: { pb: 2, vb: 9, gone: 1 } });
  expect(store.selected).toEqual({ n: 1 });
  expect([store.variables, store.amounts]).toEqual([['v1'], { pb: 2 }]);
  store.loadSelection({ a: 1 });
  expect([store.variables, store.amounts]).toEqual([[], {}]);
});
it('clears choices, variables and amounts', () => {
  store.setButtons({ variables: ['v1'], amounts: { pb: 4 } });
  store.clearChoices();
  expect(store.hasChoices).toBe(false);
});
```

Also: `unloadProject()` after `setButtons(on)` leaves `store.variables` empty.

- [ ] **Step 2:** `yarn test useViewerProjectStore` → FAIL, `setButtons` is not a function.
- [ ] **Step 3:** Implement the interfaces. `loadProject`/`unloadProject` reset the new state; `clearChoices` sets `buildModified`.
- [ ] **Step 4:** `yarn test && yarn check` → pass.
- [ ] **Step 5:** Commit `feat(viewer): track variables and rolled points`.

### Task 3: Pressing a button

**Files:**
- Create: `app/lib/viewer/buttons/press.ts`
- Modify: `app/composables/viewer/useViewerProjectStore.ts`
- Test: `app/lib/viewer/buttons/press.test.ts`

**Interfaces — Consumes:** `applySelection`, `applyButtonState`, `computePointTotals`, `rules.ts`, `makeLookup`.
**Produces:**
- `type Rng = () => number`
- `pressButton(lookup, row, state: BuildState, rng: Rng = Math.random): BuildState` — callers check `isButtonDisabled` first; a disabled button returns `state` unchanged.
- `isButtonDisabled(lookup, row, state: BuildState): boolean`
- Store: `pressButton(rowId: string)`, `isButtonDisabled(rowId: string): boolean`.

- [ ] **Step 1: Write the failing tests**

```ts
const state = (extra = {}): BuildState => ({ selected: {}, variables: [], amounts: {}, ...extra });
const setup = (rowId: string, extra: object) => {
  const project = makeProject();
  let row = project.data.rows.find((r) => r.id === rowId)!;
  if (!row) {
    row = { id: rowId, requireds: [], objects: [], allowedChoices: 0 } as unknown as ProjectRow;
    project.data.rows.push(row);
  }
  Object.assign(row, { isButtonRow: true, ...extra });
  return { lookup: makeLookup(project), row };
};
const first = () => 0;
const last = () => 0.999999;

it('draws a choice not already selected, within the row limit', () => {
  const { lookup, row } = setup('r2', { buttonRandom: true });
  const one = pressButton(lookup, row, state(), first);
  expect(one.selected).toEqual({ c: 1 });
  expect(pressButton(lookup, row, one, first).selected).toEqual({ d: 1 });
});
it('never draws a locked or unaffordable choice', () => {
  const { lookup, row } = setup('r1', { buttonRandom: true });
  expect(pressButton(lookup, row, state(), last).selected).toEqual({ m: 1 });
  expect(pressButton(lookup, row, state(), () => 1 / 6 * 1.5).selected).toEqual({ b: 1 });
});
it('lets later draws see earlier picks, without repeating them', () => {
  const { lookup, row } = setup('r1', { buttonRandom: true, buttonRandomNumber: '2' });
  expect(pressButton(lookup, row, state(), first).selected).toEqual({ a: 1, b: 1 });
  // e requires a, so it is drawable only after a
  const rng = vi.fn().mockReturnValueOnce(0).mockReturnValue(0.2);
  expect(pressButton(lookup, row, state(), rng).selected).toEqual({ a: 1, e: 1 });
});
it.each([[0.74, 'c'], [0.76, 'd']])('weighs a roll (%s → %s)', (n, id) => {
  const { lookup, row } = setup('r2', { buttonRandom: true, isWeightedRandom: true });
  row.objects[0].randomWeight = '300';
  expect(pressButton(lookup, row, state(), () => n).selected).toEqual({ [id]: 1 });
});
it('is disabled with nothing to draw, or when the row must be empty', () => {
  const { lookup, row } = setup('r2', { buttonRandom: true, isWeightedRandom: true });
  row.objects.forEach((o) => (o.randomWeight = 0));
  expect(isButtonDisabled(lookup, row, state())).toBe(true);
  const empty = setup('r2', { buttonRandom: true, onlyIfNoChoices: true });
  expect(isButtonDisabled(empty.lookup, empty.row, state({ selected: { c: 1 } }))).toBe(true);
  expect(isButtonDisabled(empty.lookup, empty.row, state())).toBe(false);
  const zero = setup('r2', { buttonRandom: true, buttonRandomNumber: 0 });
  expect(isButtonDisabled(zero.lookup, zero.row, state())).toBe(true);
});
it('toggles a variable, or sets it once', () => {
  const { lookup, row } = setup('vb', { buttonId: 'v1', buttonType: true });
  const on = pressButton(lookup, row, state());
  expect(on.variables).toEqual(['v1']);
  expect(pressButton(lookup, row, on).variables).toEqual([]);
  const once = setup('vb', { buttonId: 'v1' });
  expect(isButtonDisabled(once.lookup, once.row, on)).toBe(true);
  expect(pressButton(once.lookup, once.row, on)).toBe(on);
  const none = setup('vb', {});
  expect(isButtonDisabled(none.lookup, none.row, state())).toBe(true);
});
it('re-rolls points and prunes what no longer holds', () => {
  const { lookup, row } = setup('pb', { buttonTypeRadio: 'sumaddon', btnPointAddon: true, pointTypeRandom: 'p', randomMin: '2', randomMax: '5' });
  const high = pressButton(lookup, row, state(), last);
  expect(high.amounts).toEqual({ pb: 5 });
  // add a choice to the project requiring p >= 15, select it in `high`
  lookup.getObject('b').requireds = [{ type: 'points', required: true, reqId: 'p', reqPoints: 15, operator: '2', requireds: [] }] as any;
  const low = pressButton(lookup, row, { ...high, selected: { b: 1 } }, first);
  expect(low).toEqual(state({ amounts: { pb: 2 } }));
  const unknown = setup('pb', { buttonTypeRadio: 'sumaddon', btnPointAddon: true, pointTypeRandom: 'zz' });
  expect(isButtonDisabled(unknown.lookup, unknown.row, state())).toBe(true);
});
```

If `operator` is typed as a number in `ConditionTerm`, use `2`.

- [ ] **Step 2:** `yarn test press` → FAIL, module not found.
- [ ] **Step 3:** Implement. A draw's candidates are the row's choices that are, in order: not an info row's, not `isNotSelectable`, not selected, not drawn this press, of positive weight (weighted rows only), requirements met against selected ids + variables, and accepted by `applySelection` (non-null). Pick `floor(rng() * n)` when uniform, by cumulative weight when weighted. `isButtonDisabled` stops at the first candidate (it runs on every change). The point amount is `min + floor(rng() * (max - min + 1))`.
- [ ] **Step 4:** `yarn test && yarn check` → pass.
- [ ] **Step 5:** Commit `feat(viewer): press roll, variable and point buttons`.

### Task 4: Build codes and saved builds

**Files:**
- Modify: `app/lib/viewer/export.ts`, `app/lib/viewer/importCode.ts`, `app/lib/shared/tables/viewer_builds.ts`, `app/composables/viewer/useBackpackExport.ts`, `useBackpackImport.ts`, `useBuildLibrary.ts`, `app/components/viewer/backpack/ImportCode.vue`, `app/components/viewer/library/BuildCard.vue`
- Test: `app/lib/viewer/importCode.test.ts` (create), `app/composables/viewer/useBuildLibrary.test.ts`, existing export and import tests

**Interfaces — Consumes:** store `buttons`, `loadSelection`, `clearChoices`, `hasChoices`; `variableIds`.
**Produces:**
- `formatExportCode(selected, buildNotes, buttons?: ButtonState)`: appends `variables=` and `points=` sections (URL-safe base64 JSON, only when non-empty). Output for no buttons is byte-for-byte as before.
- `formatLegacyExportCode(selected, getObject, variables: string[] = [])`: variable ids after the choices.
- `parseImportCode(code, knownVariables: string[] = [])`: `ImportResult` gains `variables: string[]`, `amounts: Record<string, number>`. Known variable ids found in a choice list move to `variables`. A section that fails to parse is logged and ignored. The composable passes the loaded project's `variableIds`.
- `SavedBuildData.variables?: string[]`, `.amounts?: Record<string, number>`.

- [ ] **Step 1: Write the failing tests**

```ts
const buttons = { variables: ['v1'], amounts: { pb: 4 } };

it('round-trips variables and points in the new format', () => {
  const code = formatExportCode({ a: 1, m: 2 }, {}, buttons);
  expect(code).toMatch(/^a;m:2;variables=[\w-]+;points=[\w-]+$/);
  expect(parseImportCode(code)).toMatchObject({ selections: { a: 1, m: 2 }, ...buttons });
});
it('round-trips a code with only button state', () => {
  expect(parseImportCode(formatExportCode({}, {}, buttons))).toMatchObject({ selections: {}, ...buttons });
});
it('lists variables among the choices in the legacy format', () => {
  const code = formatLegacyExportCode({ a: 1 }, () => ({}) as ProjectObj, ['v1']);
  expect(code).toBe('a,v1');
  expect(parseImportCode(code, ['v1'])).toMatchObject({ selections: { a: 1 }, variables: ['v1'] });
});
it('ignores a broken section', () => {
  expect(parseImportCode('a;variables=%%%;points=bm90IGpzb24')).toMatchObject({ selections: { a: 1 }, variables: [], amounts: {} });
});
```

In `useBuildLibrary.test.ts`, following its existing setup: a saved build holds `variables` and `amounts`; `loadBuild` restores them; loading a build without those fields leaves both empty; `updateBuild($choices)` writes a build whose only content is a variable.

- [ ] **Step 2:** `yarn test importCode useBuildLibrary` → FAIL on the new expectations.
- [ ] **Step 3:** Implement. In `ImportCode.vue`, use `hasChoices` for both confirmations, `clearChoices()` for the empty code and `loadSelection` to import. In `BuildCard.vue`, `hasChoices` replaces both emptiness checks and the shown code includes the build's buttons. `loadBuild` uses `loadSelection`.
- [ ] **Step 4:** `yarn test && yarn check` → pass; no existing snapshot changes.
- [ ] **Step 5:** Commit `feat(viewer): keep variables and points in builds and codes`.

### Task 5: Requirements and scores see variables

**Files:**
- Create: `app/lib/viewer/requirementNames.ts` (+ `.test.ts`)
- Modify: `app/lib/viewer/export.ts`, `app/lib/viewer/backpack.ts` and its callers, `app/composables/viewer/useObject.ts`, `useBackpackExport.ts`, and in `app/components/viewer/`: `ViewProjectRow`, `ViewRequirement`, `ViewAddon`, `ViewScore`, `ViewScoreStatus`, `parents/ParentAddon`, `details/AddonDetails`, `details/ViewDetails`
- Test: also the existing export and backpack tests

**Interfaces — Consumes:** store `activeIds`, `variables`; `variableIds`, `variableLabel`.
**Produces:** `requirementName(id: string, getObject, rows: ProjectRow[], variables: string[]): string | null` — a choice's title; else for a known variable its button label, or `null` when it has none; else `'???'`. `variables` here is the project's `variableIds`.

- [ ] **Step 1: Write the failing tests**

```ts
it.each([['a', 'A'], ['v', 'Hard'], ['lonely', null], ['zz', '???']])('names %s as %s', (id, name) => {
  const getObject = (i: string) => (i === 'a' ? ({ title: 'A' } as ProjectObj) : undefined);
  const rows = [{ isButtonRow: true, buttonId: 'v', buttonText: 'Hard', objects: [] } as unknown as ProjectRow];
  expect(requirementName(id, getObject as any, rows, ['v', 'lonely'])).toBe(name);
});
```

In the Markdown export tests: with `variables: ['v']` passed, an addon requiring `v` and a point type with `activatedId: 'v'` both appear; a requirement line naming only `lonely` is left out. In the backpack tests: an addon requiring a variable is included when it is in the ids passed.

- [ ] **Step 2:** `yarn test` → FAIL.
- [ ] **Step 3:** Pass `activeIds` wherever a requirement or `activatedId` is evaluated (never where ids are looked up as choices). `formatExportMarkdown` takes optional `variables` (active) and `nameOf: (id) => string | null`. `ViewRequirement` and `formatCondText` drop `null` names and render nothing when none are left.
- [ ] **Step 4:** `yarn test && yarn check` → pass. Then `grep -rn "selectedIds" app/components app/composables` → only the store's own definition remains.
- [ ] **Step 5:** Commit `feat(viewer): apply variables to requirements and scores`.

### Task 6: The button, sample and parity

**Files:**
- Create: `app/components/viewer/RowButton.vue`, `docs/samples/buttons-test.json`
- Modify: `app/components/viewer/ViewProjectRow.vue`, `docs/feature-parity.md`
- Test: `app/lib/import/schema` sample test, if it lists samples

**Interfaces — Consumes:** store `pressButton`, `isButtonDisabled`, `variables`, `amounts`; `buttonKind`.

- [ ] **Step 1:** `RowButton.vue` (prop `row: ProjectRow`): PrimeVue `Button` with the label as `RichText tag="span"`; `disabled` from the store; a variable button is outlined while off and solid while on, with `aria-pressed`; a point button shows the applied amount under it as `+4 <point type name>`, words expanded. Padding per the spec, only when the value is above 0.
- [ ] **Step 2:** In `ViewProjectRow.vue`, render it inside `.row-header` after the text when `row.isButtonRow`, and show the header for a button row with no title or text.
- [ ] **Step 3:** Sample project (`$projectId: sample-buttons`, shaped like `words-test.json`): a uniform roll with a limit of 1, a weighted roll with `onlyIfNoChoices`, a toggle that unlocks a choice and changes a score, a one-time button, a point button, a requirement shown on the variable, and a reset choice.
- [ ] **Step 4:** Update `docs/feature-parity.md`: the "Button rows" section and summary counts, noting that rolls never draw selected choices.
- [ ] **Step 5:** `yarn test && yarn check && yarn lint` → pass, lint at baseline.
- [ ] **Step 6:** In the browser, load the sample and check each button, the layouts at 1400px and 500px, a saved build reload, both code formats round-trip, and the console. Expected: all behave as in the spec, no errors.
- [ ] **Step 7:** Commit `feat(viewer): show row buttons`.
