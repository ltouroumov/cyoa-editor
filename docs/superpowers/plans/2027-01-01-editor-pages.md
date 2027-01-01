# Editor Pages Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let an author edit a V2 project's navbar, special pages and backpack tabs on the Pages screen.

**Architecture:** `config` gains a navigation tree and backpack tabs, and pages gain a `pageType`. All queries and edits are pure functions in `lib/editor/pages.ts`; one composable writes them to the store; three section components replace the card grid.

**Tech Stack:** Nuxt 4, Vue 3, Pinia, PrimeVue 4 (`Tree`, `Select`, `Dialog`), Zod, Ramda, Vitest.

**Spec:** `docs/superpowers/specs/2027-01-01-editor-pages-design.md`

## Global Constraints

- `formatVersion` stays `2`. No upgrade or migration code; old-shape projects need not load.
- No new dependencies.
- Logic goes in `app/lib`; composables and stores only wrap it. Editor code never imports viewer code.
- Edits to `config` return new objects and never mutate: `DefaultProjectConfig` is shared with the store.
- Every writing action does nothing when `editorStore.readOnly`, and its control is disabled or inside `ReadOnlyArea`.
- A page is used at most once in the navigation and at most once as a tab; there is always at least one tab.
- A page in use (navigation, tab or start page) keeps its type and cannot be deleted.
- Not in scope: moving rows between pages, showing the navbar to players, sub-choices, backpack view settings, page layout and styles.
- Baseline, which every task keeps: `yarn test` passes (805 tests before Task 1 removes the upgrade's), `yarn lint` has 0 errors, `yarn check` has 0 errors.
- Commit messages end with the session's `Co-Authored-By` line. Work on branch `feat/editor-pages`.

## Review Focus

- A navigation entry or tab whose page is missing (a hand-edited file passes the schema): the screen shows the ID and stays usable. Test in Task 4.
- A heading given a blank or whitespace label: refused, never shown as an empty row. Test in Task 4.
- Dropping an entry onto itself or inside its own sub-entries: nothing changes, nothing is lost. Test in Task 4.
- Removing the start page's entry: it stays the start page, so stays locked and starred. Test in Task 4.
- A backpack width cleared, zero or negative: the width is removed. Test in Task 4.

---

### Task 1: Remove the upgrade

**Files:**
- Delete: `app/lib/import/upgrade.ts`, `app/lib/import/upgrade.test.ts`
- Create: `app/lib/import/formatVersion.ts`, `app/lib/import/formatVersion.test.ts`
- Modify: `app/lib/import/project.ts`, `app/lib/editor/library.ts`, `app/lib/editor/maintenance.ts`, `app/lib/editor/library.test.ts`, `docs/formats/v2.md`, `docs/data-formats.md`

**Interfaces (Produces):**

```ts
/** Throws `ImportError` for data from a newer editor. */
export function assertSupportedVersion(data: unknown): void;
```

- [ ] **Step 1: Write the failing test**

```ts
it('refuses a project from a newer version', () => {
  expect(() => assertSupportedVersion({ formatVersion: 3 })).toThrow(ImportError);
  expect(() => assertSupportedVersion({ formatVersion: 3 })).toThrow(/newer version/);
});

it.each([{ formatVersion: 2 }, {}, null])('accepts %o', (data) => {
  expect(() => assertSupportedVersion(data)).not.toThrow();
});
```

- [ ] **Step 2: Run** `yarn test formatVersion` — Expected: FAIL, module missing.

- [ ] **Step 3: Implement** it against `FORMAT_VERSION`, with the message `This project was made with a newer version of the editor.`

- [ ] **Step 4: Remove the upgrade.** `project.ts` (`readV2File`) and `library.ts` (`readData`) call `assertSupportedVersion` and use the data as it is; in `readData` the `ImportError` must still reach the caller. `maintenance.ts` counts what it reads. Delete both upgrade files. In `library.test.ts`, delete the two tests that expect an old shape to be upgraded: `exports a file that imports again, upgraded from an old shape` and `restores compressed data in an older shape`. In `v2.md` drop "projects without it are upgraded when read", and in `data-formats.md` "after upgrading an older `formatVersion`".

- [ ] **Step 5: Verify** — `yarn test && yarn check && yarn lint` pass, and `grep -rn "upgradeProject" app` finds nothing.

- [ ] **Step 6: Commit** — `refactor(editor): drop the upgrade of old projects`

---

### Task 2: The new format

**Files:**
- Create: `app/lib/editor/pages.ts`, `app/lib/editor/pages.test.ts`
- Modify: `app/lib/types/v2/objects/page.ts`, `app/lib/types/v2/index.ts`, `app/lib/editor/defaults.ts`, `app/lib/editor/tree.ts`, `app/lib/editor/versionData.ts`, `app/lib/import/schema/v2-format.ts`, `app/lib/import/validate.ts`, `app/lib/import/v1/{context,index,backpack}.ts`
- Test: `app/lib/editor/{defaults,tree}.test.ts`, `app/lib/import/validate.test.ts`, `app/lib/import/v1/backpack.test.ts`

**Interfaces (Produces):**

```ts
// types/v2/objects/page.ts
export type PageType = 'main' | 'special' | 'backpack';
// PageObject gains: pageType: PageType

// types/v2/index.ts
export interface NavigationEntry {
  id: string;
  label?: string;               // absent: the page's name
  page?: string;                // absent: a heading
  children?: NavigationEntry[]; // absent rather than empty
}
export interface BackpackTab { page: string; label?: string }
export interface ProjectPages { start: string; navigation: NavigationEntry[] }
export interface ProjectBackpack { tabs: BackpackTab[]; width?: number }

// lib/editor/pages.ts
export type PageUse = 'navigation' | 'backpack' | 'start';
export function navigationPageIds(navigation: NavigationEntry[]): string[]; // depth first
export function pageUses(config: ProjectConfig, pageId: string): PageUse[]; // in the order of the type

// lib/editor/tree.ts
export const canDelete: (objectId: string, config: ProjectConfig) => boolean; // no uses
// createObject(ObjectType.page, id) now includes pageType: 'main'
```

- [ ] **Step 1: Write the failing tests**

`pages.test.ts`:

```ts
const config: ProjectConfig = {
  pages: {
    start: 'home',
    navigation: [
      { id: 'e1', page: 'home' },
      { id: 'e2', label: 'Powers', children: [{ id: 'e3', page: 'shard' }] },
    ],
  },
  backpack: { tabs: [{ page: 'bag' }] },
};

it('lists the pages of the navigation, sub-levels included', () => {
  expect(navigationPageIds(config.pages.navigation)).toEqual(['home', 'shard']);
});

it.each([
  ['home', ['navigation', 'start']],
  ['shard', ['navigation']],
  ['bag', ['backpack']],
  ['other', []],
])('says where %s is used', (id, uses) => {
  expect(pageUses(config, id)).toEqual(uses);
});
```

`defaults.test.ts`, replacing the `config` assertion and adding types:

```ts
expect(config).toEqual({
  pages: {
    start: '@default',
    navigation: [{ id: '@default.entry', page: '@default' }],
  },
  backpack: { tabs: [{ page: '@backpack' }] },
});
expect(content.objects['@default']).toMatchObject({ pageType: 'main' });
expect(content.objects['@backpack']).toMatchObject({ pageType: 'backpack' });
```

`tree.test.ts`: the page from `createObject` has `pageType: 'main'`; replace the `canDelete` cases with `canDelete('@default', DefaultProjectConfig)` and `canDelete('@backpack', DefaultProjectConfig)` both `false`, and `canDelete('r', DefaultProjectConfig)` `true`.

`backpack.test.ts`: `data.config.backpack` equals `{ tabs: [{ page: '@backpack' }] }`, and the page matches `{ type: 'page', pageType: 'backpack' }`. Add to it, using `convertLegacyProject(project({}))`: `config.pages` equals the default's above, and `@default` has `pageType: 'main'`.

`validate.test.ts`: the "missing config page" case sets `p.config.pages.start = 'gone'`.

- [ ] **Step 2: Run them to see them fail**

Run: `yarn test`
Expected: FAIL in the files above (`pages.ts` missing, old shapes returned).

- [ ] **Step 3: Implement**

- Types and the functions above. `ProjectConfig` keeps its two keys.
- `defaults.ts`: the values the tests give. `context.ts` starts from the same `pages` and `backpack` as the defaults; `v1/index.ts` uses `BACKPACK_PAGE_ID` for the `@root` child.
- `versionData.ts` `countContent`: skip pages whose `pageType` is `'backpack'` instead of comparing with `config.backpack.page`.
- `v2-format.ts`: the page variant requires `pageType: z.enum(['main', 'special', 'backpack'])`; `NavigationEntry` needs `z.lazy` with an explicit `z.ZodType<NavigationEntry>`, as `ConditionTermSchema` does; `config` follows the types. The type check at the bottom of the file must still hold.
- `validate.ts`: the existing "Unknown page" check covers `pages.start`, `navigationPageIds(...)` and every tab's page. Rules come in Task 3.

- [ ] **Step 4: Verify**

Run: `yarn test && yarn check && yarn lint`
Expected: all tests pass, no errors.

- [ ] **Step 5: Commit** — `feat(editor): store page types, navigation and backpack tabs`

---

### Task 3: Validation rules

**Files:** Modify `app/lib/import/validate.ts`; test `app/lib/import/validate.test.ts`

**Interfaces:** Consumes Task 2's types and `navigationPageIds`. Produces no new names.

- [ ] **Step 1: Write the failing tests**, added to the `errors` table (`['name', expected id, mutate]`):

```ts
const page = (id: string, pageType: string) => ({ id, type: 'page', name: id, pageType });

['a special page in the navigation', 's', (p) => {
  p.content.objects.s = page('s', 'special');
  p.config.pages.navigation.push({ id: 'e', page: 's' });
}],
['a page twice in the navigation', '@default', (p) => {
  p.config.pages.navigation.push({ id: 'e', page: '@default' });
}],
['a main page as a backpack tab', '@default', (p) => {
  p.config.backpack.tabs.push({ page: '@default' });
}],
['a page in two tabs', '@backpack', (p) => {
  p.config.backpack.tabs.push({ page: '@backpack' });
}],
['a backpack without tabs', 'backpack', (p) => {
  p.config.backpack.tabs = [];
}],
['a start page that is not a main page', 's', (p) => {
  p.content.objects.s = page('s', 'special');
  p.config.pages.start = 's';
}],
```

And one accepting case: a navigation entry `{ id: 'h', label: 'Empty' }` yields `[]`.

- [ ] **Step 2: Run** `yarn test validate` — Expected: the six new cases FAIL with `[]`.

- [ ] **Step 3: Implement** in `validateProject`, one error per broken rule. A page that does not exist is reported only as unknown, not also as the wrong type.

- [ ] **Step 4: Run** `yarn test && yarn lint` — Expected: pass.

- [ ] **Step 5: Commit** — `feat(editor): check where pages are placed`

---

### Task 4: Layout edits

**Files:** Modify `app/lib/editor/pages.ts`, `app/lib/editor/pages.test.ts`

**Interfaces (Produces):** all pure; "unchanged" means the input is returned.

```ts
export type DropPosition = -1 | 0 | 1; // before, into, after: PrimeVue's values

export function pagesOfType(
  objects: Map<string, AnyObject>, root: ChildObject[], pageType: PageType,
): PageObject[]; // in `@root` order
export function entryTitle(entry: NavigationEntry, pageName: string | undefined): string;
  // label, else page name, else page ID
export function findEntry(navigation: NavigationEntry[], id: string): NavigationEntry | undefined;

export function addEntry(navigation, entry: NavigationEntry): NavigationEntry[];
  // appends at the top level; unchanged if its page is used, or it has neither page nor non-blank label
export function setEntryLabel(navigation, id: string, label: string): NavigationEntry[];
  // trimmed; blank removes the label, but is unchanged on a heading
export function setEntryPage(navigation, id: string, pageId: string): NavigationEntry[];
  // unchanged if another entry uses the page
export function clearEntryPage(navigation, id: string, pageName: string): NavigationEntry[];
  // an unlabelled entry takes pageName as its label
export function removeEntry(navigation, id: string): NavigationEntry[];
  // its children take its place
export function moveEntry(
  navigation, dragId: string, dropId: string, position: DropPosition,
): NavigationEntry[]; // 0 appends to the target's children

export function addTab(tabs, pageId: string): BackpackTab[];           // unchanged if present
export function removeTab(tabs, pageId: string): BackpackTab[];        // unchanged for the last one
export function moveTab(tabs, dragPageId: string, dropPageId: string, position: DropPosition): BackpackTab[];
  // tabs do not nest: 0 counts as 1
export function setTabLabel(tabs, pageId: string, label: string): BackpackTab[]; // trimmed; blank removes it
export function withBackpackWidth(backpack: ProjectBackpack, width: number | null | undefined): ProjectBackpack;
```

- [ ] **Step 1: Write the failing tests**, with `const nav = config.pages.navigation` from Task 2's fixture:

```ts
it('falls back to the page name, then the page ID', () => {
  expect(entryTitle({ id: 'e', label: 'L', page: 'p' }, 'N')).toBe('L');
  expect(entryTitle({ id: 'e', page: 'p' }, 'N')).toBe('N');
  expect(entryTitle({ id: 'e', page: 'gone' }, undefined)).toBe('gone');
});

it('refuses a blank heading and a page used twice', () => {
  expect(addEntry(nav, { id: 'x', label: '  ' })).toBe(nav);
  expect(addEntry(nav, { id: 'x', page: 'shard' })).toBe(nav);
  expect(setEntryPage(nav, 'e2', 'home')).toBe(nav);
  expect(setEntryLabel(nav, 'e2', ' ')).toBe(nav);
});

it('keeps a heading named when its page is cleared', () => {
  expect(findEntry(clearEntryPage(nav, 'e1', 'Home'), 'e1')).toEqual({ id: 'e1', label: 'Home' });
});

it('moves sub-entries up when their parent is removed', () => {
  expect(removeEntry(nav, 'e2')).toEqual([{ id: 'e1', page: 'home' }, { id: 'e3', page: 'shard' }]);
});

it('nests, unnests and reorders', () => {
  const nested = moveEntry(nav, 'e1', 'e2', 0);
  expect(nested).toEqual([
    { id: 'e2', label: 'Powers', children: [{ id: 'e3', page: 'shard' }, { id: 'e1', page: 'home' }] },
  ]);
  expect(moveEntry(nav, 'e3', 'e1', -1)).toEqual([
    { id: 'e3', page: 'shard' }, { id: 'e1', page: 'home' }, { id: 'e2', label: 'Powers' },
  ]);
});

it.each([['e2', 'e2'], ['e2', 'e3'], ['gone', 'e1']])('ignores moving %s onto %s', (drag, drop) => {
  expect(moveEntry(nav, drag, drop, 0)).toBe(nav);
});

it('keeps the start page after its entry is removed', () => {
  const next = { ...config, pages: { ...config.pages, navigation: removeEntry(nav, 'e1') } };
  expect(pageUses(next, 'home')).toEqual(['start']);
});

it('never removes the last tab', () => {
  expect(removeTab(config.backpack.tabs, 'bag')).toBe(config.backpack.tabs);
});

it('reorders tabs without nesting them', () => {
  const tabs = [{ page: 'a' }, { page: 'b' }];
  expect(moveTab(tabs, 'a', 'b', 0)).toEqual([{ page: 'b' }, { page: 'a' }]);
});

it.each([null, undefined, 0, -5])('drops a width of %s', (width) => {
  expect(withBackpackWidth({ tabs: [], width: 900 }, width)).toEqual({ tabs: [] });
});

it('does not mutate what it edits', () => {
  const copy = structuredClone(nav);
  removeEntry(nav, 'e2');
  moveEntry(nav, 'e1', 'e2', 0);
  expect(nav).toEqual(copy);
});
```

- [ ] **Step 2: Run** `yarn test pages` — Expected: FAIL, functions missing.

- [ ] **Step 3: Implement** the signatures above. Drop a `children` array that becomes empty.

- [ ] **Step 4: Run** `yarn test && yarn check && yarn lint` — Expected: pass.

- [ ] **Step 5: Commit** — `feat(editor): edit navigation entries and backpack tabs`

---

### Task 5: Writing to the store, and the page's type

**Files:**
- Create: `app/composables/editor/useProjectLayout.ts`
- Modify: `app/components/editor/screens/content/PageScreen.vue`

**Interfaces:**
- Consumes: Task 4's functions; `useProjectWriter().addObject`, `createObject`, `createId`, `projectStore.markDirty`.
- Produces: `useProjectLayout()` returning

```ts
addNavigationPage(): void;               // new main page in `@root`, with an entry
addHeading(label: string): void;
addToNavigation(pageId: string): void;   // main pages only
setEntryLabel(id: string, label: string): void;
setEntryPage(id: string, pageId: string): void; // main pages only
clearEntryPage(id: string): void;
removeEntry(id: string): void;
moveEntry(dragId: string, dropId: string, position: DropPosition): void;
setStartPage(pageId: string): void;      // main pages only
addSpecialPage(): void;
addBackpackTab(): void;                  // new backpack page with a view row, and its tab
addAsTab(pageId: string): void;          // backpack pages only
removeTab(pageId: string): void;
moveTab(dragPageId: string, dropPageId: string, position: DropPosition): void;
setTabLabel(pageId: string, label: string): void;
setBackpackWidth(width: number | null | undefined): void;
```

- [ ] **Step 1: Implement the composable.** Each method returns early when read-only, assigns a new `projectStore.config`, and calls `markDirty()`. New pages are named `New Page`. A new tab's view row matches `DefaultProjectContent.objects[BACKPACK_VIEW_ID]` under a new row ID, named and titled `Backpack`, with its own empty `children` list.

- [ ] **Step 2: Add the Type select to `PageScreen.vue`.** Label **Type**, options **Main**, **Special**, **Backpack**, bound to `page.pageType` through the existing draft. When `pageUses` is not empty it is disabled, with the note `Used in: <places>. Remove it there to change the type or delete the page.` Places read `the navigation`, `the backpack`, `the start page`. Move the Name field and the select out of the three-column placeholder grid only as far as needed to fit both.

- [ ] **Step 3: Verify** — `yarn test && yarn check && yarn lint` pass. With `yarn dev`, create a project at `/editor`, open the Default page: the select is disabled and names the navigation and start page.

- [ ] **Step 4: Commit** — `feat(editor): set a page's type`

---

### Task 6: The Navigation section

**Files:**
- Create in `app/components/editor/screens/content/layout/`: `NavigationSection.vue`, `PageRow.vue`, `EntryLabelDialog.vue`, `PagePickerDialog.vue`
- Modify: `ContentScreen.vue`, `utils/CardMenu.vue`, `app/composables/editor/useActionsDispatch.ts`
- Delete: `app/components/editor/screens/content/PageCard.vue`

**Interfaces:**
- Consumes: `useProjectLayout()`, `pagesOfType`, `entryTitle`, `navigationPageIds`.
- Produces: `PageRow` with props `{ pageId: string; menuItems?: MenuItem[] }` and a default slot for trailing buttons: the page's name (click pushes `{ type: 'edit-page', pageId }`), `★` if it is the start page, and `CardMenu`. `CardMenu` gains an optional `extraItems?: MenuItem[]` prop, listed before its own. Task 7 uses both.

- [ ] **Step 1: Build the section**, as the spec's sketch:
  - Header `Navigation`, buttons `+ Page` and `+ Heading`.
  - PrimeVue `Tree` with `draggableNodes` and `droppableNodes` (both false when read-only), `validate-drop`, every node expanded. On `node-drop`, call `moveEntry(dragNode.key, dropNode.key, dropPosition)` and never `accept()`, so the store stays the only source of the tree. Nodes are rebuilt from `config.pages.navigation`, never the stored objects.
  - Each node: `entryTitle`, the page name in muted text when a label differs from it, `heading` when there is no page, `★` on the start page. Clicking an entry with a page opens it; a missing page does nothing.
  - Entry menu: **Rename label**, **Set page** / **Change page**, **Remove page**, **Set as start page** (when it has a page), **Remove from navbar**.
  - Below the tree, a `Not in navigation` list of the other Main pages, as `PageRow` with an **Add to navbar** button and the extra item **Set as start page**.
  - `PagePickerDialog` lists only Main pages absent from `navigationPageIds`. `EntryLabelDialog` serves **+ Heading** (blank cannot be confirmed) and **Rename label**.

- [ ] **Step 2: Swap it in.** `ContentScreen.vue` shows the section. Remove the `New Page` action from `useActionsDispatch.ts`.

- [ ] **Step 3: Verify** — `yarn test && yarn check && yarn lint` pass. With `yarn dev`: add a heading `Powers` and two pages, drag both under it, reorder them, reload (kept), open one and return, remove the heading (children move up), delete a page listed under `Not in navigation`. No console errors.

- [ ] **Step 4: Commit** — `feat(editor): edit the navbar on the Pages screen`

---

### Task 7: Special pages and the backpack

**Files:**
- Create in `app/components/editor/screens/content/layout/`: `SpecialPagesSection.vue`, `BackpackSection.vue`
- Modify: `ContentScreen.vue`

**Interfaces:** Consumes Task 6's `PageRow` and `EntryLabelDialog`, and Task 5's composable.

- [ ] **Step 1: Special pages.** Header `Special pages`, button `+ Page`, one `PageRow` per Special page.

- [ ] **Step 2: Backpack.** Header `Backpack`, an `InputNumber` for the width (`min` 1, empty for the default) and `+ Tab`. Tabs in a flat draggable `Tree` wired to `moveTab` as in Task 6. Each shows its label or page name, opens its page on click, and has a menu with **Rename label** and **Remove from backpack** (disabled for the only tab). Unplaced Backpack pages are listed below as `PageRow` with **Add as tab**. The label dialog accepts blank here, which restores the page name.

- [ ] **Step 3: Verify** — `yarn test && yarn check && yarn lint` pass. With `yarn dev`: add a tab (its page holds one `Backpack` row), reorder and rename tabs, remove one and add it back, set and clear the width, change a new page to Special on its screen and see it move sections, download the project and import it again with the same layout. In a second browser tab (read-only) nothing can be changed and pages still open.

- [ ] **Step 4: Commit** — `feat(editor): manage special pages and backpack tabs`

---

### Task 8: Documentation

**Files:** Modify `docs/formats/v2.md`, `docs/v2-features.md`, `docs/data-formats.md`

- [ ] **Step 1:** `v2.md`: rewrite "Pages and the backpack" with `pageType`, the navigation and tab types and the spec's rules; fix the **page** note under Object Types and the planned "Screens for multiple pages" line (the editor has them, no viewer shows them).
- [ ] **Step 2:** `v2-features.md`: under Project settings, replace `Main page and page tabs` with `Start page and navigation` and `Backpack page and width` with `Backpack tabs and width`, both Editor `[Done]`; update the `Several pages` row (create, type, navbar; layout and style still placeholders).
- [ ] **Step 3:** `data-formats.md`, backpack conversion step 1: the `@backpack` page has `pageType: 'backpack'` and is the only tab in `config.backpack.tabs`.
- [ ] **Step 4: Commit** — `docs: describe the editor's page layout`
