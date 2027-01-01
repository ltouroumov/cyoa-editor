# Attaching and Removing Components Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Attach and remove components on choices, addons and rows, and give pages `display` and `choices` conditions.

**Architecture:** A catalog in `app/lib/editor` describes every component type; `ObjectComponentsForm` uses it to build the "Add component" menu, the remove buttons and a placeholder for components without a form. Page conditions are a `requirements` field like a row's, edited with a control shared with the row screen.

**Tech Stack:** Nuxt 4, Vue 3, PrimeVue 4, Pinia, Zod 4, Vitest 5 (node environment, no component tests), ramda.

**Spec:** `docs/superpowers/specs/2027-01-01-attach-components-design.md`

## Global Constraints

- Logic goes in `app/lib`; components only wrap it. Editor code never imports viewer code.
- Change the V2 format in place: no upgrade or migration code, `formatVersion` stays `2`.
- An object has at most one component of each type; a button has at most one action (`BUTTON_ACTIONS`).
- `selection-mode` is always shown on addons, with no remove button and no menu entry.
- Row visibility stays `requirements.display`. No button screen, no new editing forms.
- Every commit passes `yarn test`, `yarn check` and `yarn lint` (baseline: 0 errors, 32 warnings).
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

- A component added or removed just before leaving the screen: it is still so on return and after a reload (drafts are debounced). Checked in Task 3, Step 7.
- Read-only tab: nothing can be added or removed. Checked in Task 3, Step 7.
- Removing the last component: the section stays, with "Add component". Checked in Task 3, Step 7.
- An attached visibility condition can be edited in the condition editor without losing the component. Checked in Task 3, Step 7.
- A file holding a page without `requirements` is rejected at import instead of crashing the page screen. Tested in Task 1. Projects already in IndexedDB are deleted and imported again (see `CLAUDE.md`).

---

### Task 1: Page conditions in the format

**Files:**
- Modify: `app/lib/types/v2/objects/page.ts`, `app/lib/import/schema/v2-format.ts`, `app/lib/import/validate.ts`, `app/lib/editor/tree.ts`, `app/lib/editor/defaults.ts`, `app/lib/import/v1/index.ts`, `app/lib/import/v1/backpack.ts`, `docs/formats/v2.md`, `docs/v2-features.md`
- Test: `app/lib/editor/tree.test.ts`, `app/lib/editor/defaults.test.ts`, `app/lib/import/validate.test.ts`

**Interfaces:**
- Produces: `type PageRequirements = { display?: ConditionTerm; choices?: ConditionTerm }` in `page.ts`; `PageObject.requirements: PageRequirements` (required).

- [ ] **Step 1: Write the failing tests**
  - `tree.test.ts`, "creates named objects": add `requirements: {}` to the expected page.
  - `defaults.test.ts`: both `@default` and `@backpack` match `{ requirements: {} }`.
  - `validate.test.ts`, following the file's existing fixtures: "warns about an unknown ID in a page condition" (`display: { isSelected: 'nope' }` on a page gives one warning with that page's id); "warns about an unknown ID in a page choice condition" (same for `choices`); "rejects a page without requirements" (`V2ProjectSchema.safeParse` of a project whose page lacks the field has `success === false`).
- [ ] **Step 2: Run `yarn test app/lib/editor app/lib/import`** and see the new tests fail.
- [ ] **Step 3: Implement**
  - Add the type and field.
  - Schema: the page object gets `requirements: z.object({ display, choices })`, both optional `ConditionTermSchema`.
  - `validate.ts` `checkObject`: check a page's two conditions before its early return.
  - `createObject`, `DefaultProjectContent` and both V1 page converters set `requirements: {}`.
  - Add `requirements: {}` to any test fixture that `yarn check` reports.
- [ ] **Step 4: Update docs.** In `docs/formats/v2.md`, under "Pages, navigation and the backpack", document `requirements`: `display` hides the page and keeps its picks, and also removes it from the navbar or backpack tabs; `choices` when false deselects the choices on its rows; no `allowedChoices`. Note that what happens when the start page is hidden is not decided. In `docs/v2-features.md`, add "Page display condition" and "Page choice condition" rows after the row ones, `[Done]` / `[Missing]` / `[Missing]`.
- [ ] **Step 5: Run `yarn test && yarn check && yarn lint`**, all pass.
- [ ] **Step 6: Commit** `feat: give pages display and choice conditions`

### Task 2: Component catalog

**Files:**
- Create: `app/lib/editor/components.ts`, `app/lib/editor/components.test.ts`

**Interfaces:**
- Produces:

```ts
type ComponentEntry<T extends ComponentType> = {
  label: string;
  on: readonly ObjectType[];
  /** Always shown by its screen: never added or removed. */
  fixed?: boolean;
  create: () => NonNullable<ComponentMap[T]>;
};
export const COMPONENT_CATALOG: { [T in ComponentType]: ComponentEntry<T> };
/** In catalog order. */
export function addableComponents(objectType: ObjectType, components: ComponentMap): ComponentType[];
export function attachComponent(components: ComponentMap, type: ComponentType): void; // mutates; keeps an existing one
export function detachComponent(components: ComponentMap, type: ComponentType): void; // mutates; no-op on a fixed one
```

Catalog, in this order (`create` also sets `type`):

| Type | Label | On | Starting fields |
|---|---|---|---|
| `price` | Scores | choice, addon | `scores: []` |
| `requirements` | Requirements | choice, addon, button | `requirements: []`, `mode: all` |
| `visibility` | Visibility | choice, addon, button | `condition: { allOf: [] }` |
| `selection-mode` (fixed) | Selection mode | addon | `mode: 'auto'` |
| `multi-select` | Multi-select | choice | none |
| `display-only` | Display only | choice | none |
| `image-upload` | Image upload | choice | none |
| `draw-weight` | Draw weight | choice | `weight: 100` |
| `groups` | Groups | choice, row | `groupIds: []` |
| `grants` | Grants | choice | `targets: []` |
| `granted` | Granted | choice | `when: { allOf: [] }` |
| `excludes` | Excludes | choice | `targets: []` |
| `adjust-limit` | Adjust limit | choice | `limits: []` |
| `multiply-score` | Multiply score | choice | `factors: []` |
| `backpack-view` | Backpack view | row | none |
| `draw` | Draw action | button | `count: 1` |
| `roll-score` | Roll score action | button | `scoreId: ''`, `min: 0`, `max: 0` |
| `toggle` | Toggle action | button | `variableId: ''` |
| `reset` | Reset action | button | none |

- [ ] **Step 1: Write the failing tests**

```ts
it('offers what fits the type', () => {
  expect(addableComponents(ObjectType.addon, {})).toEqual(['price', 'requirements', 'visibility']);
  expect(addableComponents(ObjectType.row, {})).toEqual(['groups', 'backpack-view']);
  expect(addableComponents(ObjectType.page, {})).toEqual([]);
  expect(addableComponents(ObjectType.choice, {})).toHaveLength(13);
});
it('leaves out what is attached', () => {
  const components: ComponentMap = {};
  attachComponent(components, ComponentType.Groups);
  expect(addableComponents(ObjectType.row, components)).toEqual(['backpack-view']);
});
it('offers no second button action', () => {
  const components: ComponentMap = {};
  attachComponent(components, ComponentType.Reset);
  expect(addableComponents(ObjectType.button, components)).toEqual(['requirements', 'visibility']);
});
it('builds each component with its own type and a fresh value', () => {
  for (const type of Object.values(ComponentType)) {
    const { create } = COMPONENT_CATALOG[type];
    expect(create().type).toBe(type);
    expect(create()).not.toBe(create());
  }
});
it('keeps an attached component, and removes it', () => {
  const components: ComponentMap = { 'draw-weight': { type: ComponentType.DrawWeight, weight: 5 } };
  attachComponent(components, ComponentType.DrawWeight);
  expect(components['draw-weight']?.weight).toBe(5);
  detachComponent(components, ComponentType.DrawWeight);
  expect(components).toEqual({});
});
it('does not remove a fixed component', () => {
  const components: ComponentMap = { 'selection-mode': { type: ComponentType.SelectionMode, mode: 'manual' } };
  detachComponent(components, ComponentType.SelectionMode);
  expect(components['selection-mode']?.mode).toBe('manual');
});
```

- [ ] **Step 2: Run `yarn test app/lib/editor/components`**, fails on the missing module.
- [ ] **Step 3: Implement `components.ts`** with the interfaces above.
- [ ] **Step 4: Run `yarn test && yarn check && yarn lint`**, all pass.
- [ ] **Step 5: Commit** `feat(editor): describe every component in a catalog`

### Task 3: Add and remove on screen

**Files:**
- Modify: `app/components/editor/screens/content/object/ObjectComponentsForm.vue`, `.../object/ObjectVisibilityForm.vue`, `.../RowScreenHeader.vue`, `docs/v2-features.md`
- Create: `.../row/RowComponentsForm.vue`

**Interfaces:**
- Consumes: `COMPONENT_CATALOG`, `addableComponents`, `attachComponent`, `detachComponent` from Task 2.
- Produces: `ObjectComponentsForm` with model `ChoiceObject | AddonObject | RowObject`; props `forms` and `always` unchanged. `RowComponentsForm` with model `RowObject`, passing `forms = {}`.

- [ ] **Step 1: Extend `ObjectComponentsForm`.** One entry per attached or `always` type, including those with no form. Such an entry is a box (`border border-surface-700 rounded p-2`) with the catalog label and the text "No editor yet".
- [ ] **Step 2: Add the remove button** to every entry whose catalog entry is not `fixed`: an `IconButton` with `solar--trash-bin-trash-line-duotone`, confirmed with `$confirm.require({ group: 'popup', ... })`, header `Remove <label>`, message `Remove this component?`, then `detachComponent`.
- [ ] **Step 3: Add the menu** below the entries: a button "Add component" opening a PrimeVue popup `Menu` of `addableComponents(object.type, object.components)` by label; choosing one calls `attachComponent`. Hide the button when the list is empty.
- [ ] **Step 4: Update `ObjectVisibilityForm`'s confirmation** (trash inside the condition editor): message `Remove this condition? This removes the visibility component.`; drop the "cannot be added back" comment.
- [ ] **Step 5: Add the row section.** `RowScreenHeader.vue` gets a full-width "Components" section, with the same heading style as "Layout", below the three-column grid, holding `<RowComponentsForm v-model="row" />`.
- [ ] **Step 6: Update `docs/v2-features.md`.** Rows "Addons with their own image", "Requirements on addons" and "Choice or addon visibility" no longer say components cannot be added; requirement list and addon requirement notes drop "only where … already present".
- [ ] **Step 7: Check in the running app** (`yarn dev`, editor, a test project):
  - On a choice, add Visibility: open its condition, add "Is Selected" with the AND button, and the component stays.
  - Add Multi-select: a "No editor yet" box appears, and it leaves the menu. Remove it.
  - On an addon, Selection mode has no remove button and is not in the menu.
  - On a row, the menu holds only Groups and Backpack view.
  - Add a component, go back at once, reopen, then reload: it is there. Same for removing.
  - Remove every component: "Add component" is still there.
  - In a second tab on the same project (read-only), adding and removing do nothing.
- [ ] **Step 8: Run `yarn test && yarn check && yarn lint`**, all pass.
- [ ] **Step 9: Commit** `feat(editor): add and remove components`

### Task 4: Page conditions on screen

**Files:**
- Create: `app/components/editor/screens/content/object/ObjectConditionField.vue`
- Modify: `.../row/RowRequirementsForm.vue`, `.../PageScreen.vue`, `docs/v2-features.md`

**Interfaces:**
- Consumes: `PageObject.requirements` from Task 1.
- Produces: `ObjectConditionField` with model `ConditionTerm | undefined`; props `label: string`, `emptyText: string`, `dialogTitle: string`.

- [ ] **Step 1: Move the condition control** (the `IftaLabel` block and its `EditConditionModal` dialog) out of `RowRequirementsForm` into `ObjectConditionField`, and use it twice there: "Display Condition" / "Always Visible" and "Choice Condition" / "Always Enabled", with dialog title `Edit Requirements for <name>`. A `{ remove: true }` result sets the model to `undefined`.
- [ ] **Step 2: Add a "Requirements" section to `PageScreen`** inside its `ReadOnlyArea`, with the same two fields bound to `page.requirements.display` and `page.requirements.choices`.
- [ ] **Step 3: In `docs/v2-features.md`**, set the two page condition rows' Editor column to `[Done]`.
- [ ] **Step 4: Check in the running app:** set and remove both conditions on a page and on a row; both survive a reload.
- [ ] **Step 5: Run `yarn test && yarn check && yarn lint`**, all pass.
- [ ] **Step 6: Commit** `feat(editor): edit page conditions`
