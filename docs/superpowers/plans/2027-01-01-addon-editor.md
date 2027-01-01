# Addon Editor Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the addon placeholder screen with an editor, and give addons a selection mode.

**Architecture:** A new `selection-mode` component in V2, set by the V1 import. The choice screen's forms and layout move into shared components under `screens/content/object/`; choice and addon each keep thin per-type components that use them.

**Tech Stack:** Nuxt 4, Vue 3, PrimeVue 4, Pinia, zod, ramda, vitest.

**Spec:** `docs/superpowers/specs/2027-01-01-addon-editor-design.md`

## Global Constraints

- `'selection-mode': { type: 'selection-mode'; mode: 'auto' | 'manual' }`; absent means `auto`.
- Change the V2 format in place: no upgrade code, `formatVersion` stays `2`.
- Logic goes in `app/lib`. Editor code never imports from viewer code. (`app/lib/import` is exempt, as today.)
- No way to add a component, no image picking, no "is this addon active" conditions, no V2 viewer.
- Each object type keeps its own components (`ChoiceHeaderForm.vue` and `AddonHeaderForm.vue`), both using one shared component.
- Visibility, requirements and scores show only when the object has the component. The selection mode always shows.
- Baseline on this branch: `yarn test` 889 passing, `yarn check` clean, `yarn lint` 0 errors and 32 warnings. Add no errors or warnings.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

1. An addon set to "Player toggles", downloaded and imported again, must stay manual (Task 1 test).
2. A V1 addon whose requirement tests nothing must get no `visibility` or `requirements`, so no empty box (Task 2 test).
3. A new addon, with no components, must show Automatic (Task 1 test).
4. Removing an addon's visibility must leave its requirements and mode alone (Task 4 browser check).
5. In a read-only tab, nothing on the addon screen may be editable (Task 4 browser check).

The repo has no component tests (vitest runs in `node`), so the UI tasks are proved by type check, lint and a browser check.

---

### Task 1: The `selection-mode` component

**Files:**
- Modify: `app/lib/types/v2/objects/components/choice.ts`
- Modify: `app/lib/import/schema/v2-format.ts` (`ComponentMapSchema`)
- Create: `app/lib/editor/selectionMode.ts`, `app/lib/editor/selectionMode.test.ts`
- Modify: `app/lib/import/project.test.ts`
- Modify: `docs/formats/v2.md`

**Interfaces:**
- Produces: `ComponentType.SelectionMode = 'selection-mode'`; `type SelectionMode = 'auto' | 'manual'`; `interface SelectionModeComponent extends BaseComponent<ComponentType.SelectionMode> { mode: SelectionMode }`; the matching `ComponentMap` key; `selectionModeOf(components: ComponentMap): SelectionMode`.

- [ ] **Step 1: Write the failing tests**

In `selectionMode.test.ts`:

```ts
it('is automatic without the component', () => {
  expect(selectionModeOf({})).toBe('auto');
});

it('reads the mode of the component', () => {
  expect(
    selectionModeOf({
      'selection-mode': { type: ComponentType.SelectionMode, mode: 'manual' },
    }),
  ).toBe('manual');
});
```

In `project.test.ts`, add `keeps an addon's selection mode through a download`: import `{ rows: [{ id: 'r', objects: [{ id: 'a', addons: [{ id: 'x', title: 'Extra' }] }] }] }` with `importProject`, set `data.content.objects.x.components['selection-mode']` to `{ type: 'selection-mode', mode: 'manual' }`, pass it through `toProjectFile(data, details)` and `importProject(JSON.parse(file))`, and expect the component to be equal to what was set.

- [ ] **Step 2: Run `yarn test selectionMode project`.** Expected: FAIL, `selectionMode` does not exist. The round-trip test may fail or pass, depending on whether the reader keeps unknown components.

- [ ] **Step 3: Add the types, the schema entry (`mode: z.enum(['auto', 'manual'])`) and `selectionModeOf`.**

- [ ] **Step 4: Document it in `docs/formats/v2.md`**

Add a component table row: `` `selection-mode` | addon | `mode: 'auto' \| 'manual'` (absent: `auto`) ``. Under "Meaning of effects" add: an `auto` addon is active whenever it is visible to the rules and its requirements are met; a `manual` addon is toggled by the player, only while its requirements are met; `visibility` and `requirements` are independent of each other and of the mode.

- [ ] **Step 5: Run `yarn test selectionMode project`.** Expected: PASS.

- [ ] **Step 6: Commit** `feat: give addons a selection mode`

---

### Task 2: Import V1 addons as automatic, with requirements

**Files:**
- Modify: `app/lib/import/v1/choice.ts` (`convertAddon`)
- Modify: `app/lib/import/warnings.ts` (remove `'addon-labels'`)
- Test: `app/lib/import/v1/choice.test.ts`

**Interfaces:**
- Consumes: `ComponentType.SelectionMode` from Task 1; `convertRequirement(term, ctx.refs, ctx.text)`.
- Produces: imported addons with `selection-mode` `auto`, plus `visibility` and `requirements` (mode `all`) when the V1 list tests something.

- [ ] **Step 1: Write the failing tests**

Replace the test `warns about requirement text on an addon` with these, in `describe('convertAddon')`:

```ts
it('is automatic, and needs what it shows on', () => {
  const { ctx, warnings, v1 } = setup({
    addons: [
      { title: 'Extra', requireds: [{ ...condition('b'), beforeText: 'Only with' }] },
    ],
  });

  const { components } = convertAddon(ctx, v1.addons[0]!);

  expect(components['selection-mode']?.mode).toBe('auto');
  expect(components.visibility?.condition).toEqual({ isSelected: 'b' });
  expect(components.requirements?.mode).toBe('all');
  expect(components.requirements?.requirements).toEqual([
    expect.objectContaining({
      type: 'required',
      terms: [{ isSelected: 'b' }],
      beforeText: 'Only with',
      hidden: false,
    }),
  ]);
  expect(warnings).toEqual([]);
});

it('gets no condition from an empty requirement', () => {
  const { ctx, v1 } = setup({
    addons: [{ title: 'Extra', requireds: [condition('')] }],
  });

  expect(Object.keys(convertAddon(ctx, v1.addons[0]!).components)).toEqual([
    'selection-mode',
  ]);
});
```

- [ ] **Step 2: Run `yarn test v1/choice`.** Expected: the two new tests FAIL.

- [ ] **Step 3: Change `convertAddon`.** Build the requirements as `convertComponents` does for a choice, delete the warning and its code.

- [ ] **Step 4: Run `yarn test`.** Expected: all PASS.

- [ ] **Step 5: Commit** `feat: import V1 addons as automatic, with their requirements`

---

### Task 3: Share the choice screen's forms

**Files** (all under `app/components/editor/screens/content/`):
- Create in `object/`: `ObjectEditLayout.vue`, `ObjectHeaderForm.vue`, `ObjectImage.vue`, `ObjectStyleForm.vue`, `ObjectComponentsForm.vue`, `ObjectRequirementsForm.vue`, `ObjectScoresForm.vue`, `ObjectVisibilityForm.vue`
- Create: `choice/components/ChoiceVisibilityForm.vue`
- Modify: `ChoiceScreen.vue`, `choice/ChoiceHeaderForm.vue`, `choice/ChoiceStyleForm.vue`, `choice/ChoiceComponentsForm.vue`, `choice/components/ChoiceRequirementsForm.vue`, `choice/components/ChoiceScoreForm.vue`
- Delete: `choice/ChoiceImage.vue` (moves to `object/ObjectImage.vue`; update `ChoiceCard.vue` and `AddonCard.vue`)

**Interfaces** (what Task 4 uses):

| Component | Props and models | Notes |
|---|---|---|
| `ObjectEditLayout` | `id: string`, `styleTitle: string`, `v-model:name` (string); slots `header`, `selection`, `components`, `styles` | `ReadOnlyArea` and `Fluid` around name, ID and the sections of today's `ChoiceScreen`. `selection` is a "Selection" section between Header and Components, left out when the slot is not given |
| `ObjectHeaderForm` | `v-model`: `ChoiceHeader \| AddonHeader \| undefined` | Today's `ChoiceHeaderForm` body |
| `ObjectImage` | `mediaId: string`, `width?: string` | |
| `ObjectStyleForm` | `v-model`: `string[] \| undefined`, `target: StyleTarget` | Lists only rules of `target` |
| `ObjectComponentsForm` | `v-model`: `ChoiceObject \| AddonObject`, `forms: Partial<Record<ComponentType, Component>>` | The two-column grid; for each component the object has and `forms` lists, `<component :is v-model="object">` |
| `ObjectRequirementsForm` | `v-model`: `RequirementsComponent`, `name: string` | Mutates the model's fields, as today |
| `ObjectScoresForm` | `v-model`: `ScoresComponent`, `name: string` | Same |
| `ObjectVisibilityForm` | `condition: ConditionTerm`; emits `update(condition: ConditionTerm \| undefined)` | A bordered box spanning both columns, holding `<EditCondition title="Visible When" compact>` |

Per-type components take `v-model` of their object and pass the parts down. `ChoiceVisibilityForm` sets `components.visibility.condition`, and on `undefined` deletes `components.visibility`.

- [ ] **Step 1: Move the forms into `object/` and make the choice components use them.** This is a move: keep markup and behaviour. Two label fixes in the score form: its dialog header becomes `Edit Score for <name>` (`Add Score for <name>` when adding) and its confirm header `Remove Score`.

- [ ] **Step 2: Register `ComponentType.Visibility` → `ChoiceVisibilityForm` in `ChoiceComponentsForm`,** next to requirements and scores.

- [ ] **Step 3: Run `yarn check && yarn lint && yarn test`.** Expected: the baseline, no new errors or warnings.

- [ ] **Step 4: Commit** `refactor(editor): share the choice screen's forms`

---

### Task 4: The addon screen

**Files** (under `app/components/editor/screens/content/` unless given):
- Create: `AddonScreen.vue`, `addon/AddonHeaderForm.vue`, `addon/AddonStyleForm.vue`, `addon/AddonSelectionForm.vue`, `addon/AddonComponentsForm.vue`, `addon/components/AddonRequirementsForm.vue`, `addon/components/AddonScoreForm.vue`, `addon/components/AddonVisibilityForm.vue`
- Modify: `app/composables/editor/useScreenDispatch.ts` (`edit-addon`)
- Modify: `docs/v2-features.md`

**Interfaces:**
- Consumes: Task 3's shared components; `selectionModeOf` and `SelectionMode` from Task 1; `useDraftObject(() => props.addonId, ObjectType.addon)`.
- Produces: `AddonScreen` with props `{ addonId: string }`.

- [ ] **Step 1: Write the per-type components and `AddonScreen`,** mirroring the choice ones. `styleTitle` is `Addon Styles` and the style target `StyleTarget.addon`. `AddonSelectionForm` is a `SelectButton` (`allow-empty` false) with options `Automatic` (`auto`) and `Player toggles` (`manual`); it reads `selectionModeOf` and writes the whole component. The screen has no child list.

- [ ] **Step 2: Dispatch `edit-addon` to `AddonScreen`** as an async component, like `ChoiceScreen`.

- [ ] **Step 3: Update `docs/v2-features.md`**
  - "Addons with their own image": Editor stays `[Partial]`; note: "Edited on their own screen; components cannot be added, and the image cannot be set".
  - "Attach styles to pages, addons, buttons, scores": `[Partial]`, "Addons only".
  - "Requirements on addons" and "Choice or addon visibility": `[Partial]`, "Only where imported or already present".
  - "Scores on addons": `[Partial]`, "Only on addons that already have scores".
  - Add under Selection and rows: `| Addons chosen automatically or by the player | [Done] | [Done] | [Missing] | selection-mode |`.

- [ ] **Step 4: Run `yarn check && yarn lint && yarn test`.** Expected: the baseline.

- [ ] **Step 5: Check in the browser**

Write a V1 file in the scratchpad with one row and two choices, the second having an addon with title, text and a requirement on the first. Run `yarn dev`, import it at `/editor`, and confirm:
- the addon opens with header, Automatic, Visible When, and Requirements; no Scores box;
- switching to Player toggles and editing the title survive a reload;
- removing Visible When removes that box only;
- a New Addon shows name, header, Automatic and styles only;
- a second tab on the project is read-only on the addon screen;
- a choice with requirements still edits as before.

Stop the dev server afterwards.

- [ ] **Step 6: Commit** `feat(editor): edit addons`
