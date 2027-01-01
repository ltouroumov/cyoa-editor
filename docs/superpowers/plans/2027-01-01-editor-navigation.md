# Editor Navigation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every element of a V2 project has a place in the editor's navigation, with stub screens where nothing exists yet.

**Architecture:** A plain table in `lib/editor/sections.ts` names the top-level sections and groups them into menus; the menu bar, breadcrumbs, screen dispatch and URL restore all read it. One `StubScreen` component serves every unbuilt screen. Addons and buttons become ordinary stack screens.

**Tech Stack:** Nuxt, Vue 3, Pinia, PrimeVue `Menu`, Vitest (node environment, no DOM).

**Spec:** `docs/superpowers/specs/2027-01-01-editor-navigation-design.md`

## Global Constraints

- Branch: `feat/editor-navigation`. Run all commands from the repository root.
- Logic goes in `app/lib`; composables and stores only wrap it. Editor code never imports from viewer code.
- No section's editing features, no V2 format change, no restyling of existing screens.
- Existing root names (`content`, `scores`, `media`, `styles`) do not change; new ones are `variables`, `groups`, `words`.
- A URL with an unknown root opens Content.
- Menus: **Content** (no submenu); **Logic**: Scores, Variables, Groups, Words; **Design**: Styles, Images. No Settings menu.
- Stub screens show the name, what it will hold, and that it is not built yet, with a breadcrumb and no action buttons.
- The drawer, search and clipboard stay as they are.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

1. Clicking the first breadcrumb from three or more levels deep (page › row › choice › addon) should go to that page, not up one level (Task 3).
2. A tab still showing `screen=object:undefined`, or a URL naming a deleted object, should open the section without errors (Task 3).
3. A URL root such as `toString` or `constructor` should open Content (Task 1).
4. An addon or button with an empty name should still have a readable title and breadcrumb: its ID (Task 3).
5. A narrow window should still show all three menus, and an open menu should not be clipped (Task 2).

---

### Task 1: Sections and their stub screens

**Files:**
- Create: `app/lib/editor/sections.ts`, `app/lib/editor/sections.test.ts`, `app/components/editor/screens/StubScreen.vue`
- Modify: `app/composables/editor/useEditorStore.ts`, `app/composables/editor/useScreenDispatch.ts`, `app/composables/editor/useEditorLibrary.ts:63-69`

**Interfaces:**
- Produces, in `~/lib/editor/sections`:
  - `type EditorRoot = 'content' | 'scores' | 'variables' | 'groups' | 'words' | 'styles' | 'media'`
  - `type Section = { label: string; icon: string; stub?: string }`
  - `const SECTIONS: Record<EditorRoot, Section>`
  - `const SECTION_MENUS: { label: string; icon: string; roots: EditorRoot[] }[]`
  - `function toEditorRoot(value: string | undefined): EditorRoot`
- Produces: `StubScreen.vue` with props `{ title: string; description: string }`.

- [ ] **Step 1: Write the failing test** in `app/lib/editor/sections.test.ts`

```ts
import { describe, expect, it } from 'vitest';

import { SECTIONS, SECTION_MENUS, toEditorRoot } from '~/lib/editor/sections';

describe('editor sections', () => {
  it('groups every section into one menu', () => {
    expect(SECTION_MENUS.map((m) => [m.label, m.roots])).toEqual([
      ['Content', ['content']],
      ['Logic', ['scores', 'variables', 'groups', 'words']],
      ['Design', ['styles', 'media']],
    ]);
    expect(SECTION_MENUS.flatMap((m) => m.roots).sort()).toEqual(
      Object.keys(SECTIONS).sort(),
    );
  });

  it('opens Content for a root it does not know', () => {
    expect(toEditorRoot('words')).toBe('words');
    for (const value of [undefined, '', 'nope', 'toString', 'constructor']) {
      expect(toEditorRoot(value)).toBe('content');
    }
  });
});
```

- [ ] **Step 2: Run** `yarn test app/lib/editor/sections.test.ts`. Expected: FAIL, cannot resolve `~/lib/editor/sections`.

- [ ] **Step 3: Implement `app/lib/editor/sections.ts`**

`toEditorRoot` tests own properties of `SECTIONS`. Labels, icons (`iconify solar--…`) and stub copy:

| Root | Label | Icon | `stub` |
|---|---|---|---|
| `content` | Pages | `documents-line-duotone` | none |
| `scores` | Scores | `card-2-line-duotone` | none |
| `variables` | Variables | `card-line-duotone` | `On/off values that conditions can test and buttons can flip.` |
| `groups` | Groups | `layers-line-duotone` | `Named sets of choices and rows, used by conditions, effects and backpack views.` |
| `words` | Words | `text-field-line-duotone` | `Phrases written as {{id}} in text, which can change with conditions.` |
| `styles` | Styles | `pallete-2-line-duotone` | none |
| `media` | Images | `gallery-wide-line-duotone` | none |

Menu icons: Content `documents-minimalistic-line-duotone`, Logic `branching-paths-up-line-duotone`, Design `pallete-2-line-duotone`.

- [ ] **Step 4: Run** `yarn test app/lib/editor/sections.test.ts`. Expected: 2 tests PASS.

- [ ] **Step 5: Create `StubScreen.vue`**: the title as a heading, the description, then the line `Not built yet.`, muted and centred.

- [ ] **Step 6: Wire the roots**
  - `useEditorStore.ts`: replace `EditorStackRoot` with `EditorRoot`.
  - `useScreenDispatch.ts`: `bcHome` becomes `SECTIONS[editorStore.root]` (label, icon, `root: true`, `command: () => editorStore.clearStack()`), replacing the switch. In `screen`, a section with a `stub` returns `StubScreen` with `{ title: label, description: stub }`.
  - `useEditorLibrary.ts`: restore with `editorStore.root = toEditorRoot(hashState.root)`, dropping the `if` and the `as any`.

- [ ] **Step 7: Run** `yarn test && yarn lint`. Expected: all pass, no lint errors.

- [ ] **Step 8: Commit** `feat(editor): name the editor sections and stub the missing ones`

---

### Task 2: Grouped menus

**Files:**
- Modify: `app/lib/types/editor/menu.ts`, `app/components/editor/menu/MenuBarItem.vue`, `app/components/editor/menu/EditorMenuBar.vue`

**Interfaces:**
- Consumes: `SECTIONS`, `SECTION_MENUS`, `editorStore.root`.
- Produces: `MenuBarItemData` gains `active?: boolean` and `class?: string`.

- [ ] **Step 1: Build the menu from the table** in `EditorMenuBar.vue`

Replace the `TABS` constant with a `computed` over `SECTION_MENUS`. A menu with one root has `command: () => editorStore.clearStack(root)` and no `menu`. Otherwise it has no command, and one entry per root with that section's label, icon and command. `active` is true when the menu's roots include `editorStore.root`; the current entry gets `class: 'section-active'`.

- [ ] **Step 2: Make the whole item one button** in `MenuBarItem.vue`

Remove the separate "…" button and its styles. The item is a `<button type="button">` (icon, label, and `solar--alt-arrow-down-line-duotone` when it has a `menu`). It toggles the menu when there is one, else calls `item.command`. `onClickOutside` watches the whole `<li>`, so opening another menu closes this one. Choosing an entry closes the menu: pass `Menu` a computed model whose commands close it first. Highlight `item.active` on the button and `:deep(.section-active)` in the menu, using the existing surface and primary colors.

- [ ] **Step 3: Run** `yarn lint && yarn test`. Expected: no errors.

- [ ] **Step 4: Check in the browser** (`yarn dev`, `/editor`, open or create a project)
  - Content goes straight to the pages.
  - Logic and Design open on click; only one is open at a time; choosing an entry or clicking outside closes it.
  - All seven sections open with the right breadcrumb, and a reload stays on each.
  - The menu and entry of the current section are highlighted.
  - At 400px wide, all three menus are visible and an open menu is not clipped.

- [ ] **Step 5: Commit** `feat(editor): group the editor sections into menus`

---

### Task 3: Addon and button screens

**Files:**
- Modify: `app/lib/editor/routing.ts`, `app/lib/editor/screenStack.ts`, `app/composables/editor/useScreenDispatch.ts`, `app/composables/editor/useEditorStore.ts` (`popStack`), `app/components/editor/screens/content/AddonCard.vue`, `app/components/editor/screens/content/ButtonCard.vue`, `docs/v2-features.md`
- Test: `app/lib/editor/screenStack.test.ts`, create `app/composables/editor/useEditorStore.test.ts`

**Interfaces:**
- Consumes: `StubScreen.vue`.
- Produces: stack entries `{ type: 'edit-addon', addonId: string }` and `{ type: 'edit-button', buttonId: string }`.

- [ ] **Step 1: Write the failing tests**

In `screenStack.test.ts`: delete the "either name" test, add `{ type: 'edit-addon', addonId: 'gone' }` and `{ type: 'edit-button', buttonId: 'gone' }` to the list in `stackExists`, and add:

```ts
describe('addon and button screens', () => {
  const nested = (type: ObjectType, id: string) =>
    ({
      ...source,
      objects: new Map([...source.objects, [id, { id, type }]]),
      getParents: () => ['p', 'r', id],
    }) as any;

  it.each([
    [ObjectType.addon, { type: 'edit-addon', addonId: 'x' }],
    [ObjectType.button, { type: 'edit-button', buttonId: 'x' }],
  ])('survives the URL: %s', (type, screen) => {
    const { objectId, type: hint } = deserializeScreen(serializeScreen(screen))!;
    expect(
      buildStackFromObjectId(nested(type, 'x'), objectId, hint).at(-1),
    ).toEqual(screen);
  });

  it('opens nothing for a URL that names no object', () => {
    expect(buildStackFromObjectId(source, 'undefined', 'object')).toEqual([]);
  });
});
```

(import `deserializeScreen` and `serializeScreen` from `~/lib/editor/routing`)

`useEditorStore.test.ts`:

```ts
import { createPinia, setActivePinia } from 'pinia';
import { beforeAll, expect, it, vi } from 'vitest';
import * as vue from 'vue';

import { useEditorStore } from '~/composables/editor/useEditorStore';

beforeAll(() => {
  for (const name of ['ref', 'computed', 'nextTick'] as const) {
    vi.stubGlobal(name, vue[name]);
  }
});

it('goes back to the first screen from deeper in the stack', () => {
  setActivePinia(createPinia());
  const store = useEditorStore();
  for (const type of ['a', 'b', 'c']) store.pushScreen({ type });
  store.popStack(0);
  expect(store.stack).toEqual([{ type: 'a' }]);
});
```

- [ ] **Step 2: Run** `yarn test app/lib/editor/screenStack.test.ts app/composables/editor/useEditorStore.test.ts`. Expected: FAIL on the button round trip, on `stackExists` for `edit-button`, and on `popStack(0)` (two screens left).

- [ ] **Step 3: Implement**
  - `serializeScreen`: `edit-button` → `object:<buttonId>`.
  - `buildStackFromObjectId`: a button pushes `{ type: 'edit-button', buttonId }`, replacing the "no screen yet" comment.
  - `stackExists`: `edit-addon` checks `addonId` only; add `edit-button`.
  - `popStack(index?: number)`: test `index !== undefined`.
  - `AddonCard.vue`: push `addonId` instead of `choiceId`.

- [ ] **Step 4: Run** the command from Step 2. Expected: PASS.

- [ ] **Step 5: Add the screens**
  - `ButtonCard.vue`: the name pushes `edit-button` on click, styled like the addon card's (`cursor-pointer`, underline on hover).
  - `useScreenDispatch.ts`: `edit-addon` and `edit-button` return `StubScreen`, titled `name || id`, with `The addon's header, image, scores and requirements.` or `The button's header, action and conditions.` Keep `screen.props` different per object, as the component is keyed on it (pass `title` and `description`, plus `data-id`).
  - `bcStack`: both cases, labelled `name || id`, icons `solar--add-square-line-duotone` and `solar--cursor-square-line-duotone`.

- [ ] **Step 6: Update `docs/v2-features.md`**
  - Navigation: sections are content, scores, variables, groups, words, styles and images; variables, groups and words are `[Stub]`; Breadcrumbs and URL restore are `[Done]`.
  - Objects and pages: addon and button notes say they open a placeholder screen.

- [ ] **Step 7: Check in the browser**
  - Open an addon from its card: breadcrumb shows its name, the URL has its ID, and a reload stays on it.
  - The same for a button (import `docs/samples/buttons-test.json` for one).
  - Ctrl+K opens an addon and a button on their screens.
  - Clearing an addon's name is not possible yet, so check the ID fallback by reading the two `name || id` uses.
  - From an addon, clicking the page breadcrumb goes to the page.

- [ ] **Step 8: Run** `yarn test && yarn lint`. Expected: all pass, no lint errors.

- [ ] **Step 9: Commit** `feat(editor): give addons and buttons their own screens`
