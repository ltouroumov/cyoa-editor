# Backpack Modal Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the backpack modal into a headless dialog: a panel holding only the backpack, floating buttons around it, and a folding Save / Load drawer.

**Architecture:** `BackpackModal.vue` becomes the layout shell and keeps the export state. The buttons, the export status card and the drawer are each their own component. No logic changes, so nothing moves to `app/lib`.

**Tech Stack:** Nuxt 4, PrimeVue 4 (`Dialog` `#container` slot, `Popover`, `v-tooltip`), Tailwind 4, `@iconify/tailwind4` carbon icons.

**Spec:** `docs/superpowers/specs/2026-12-28-backpack-modal-redesign-design.md`

## Global Constraints

- Do not change `BackpackView.vue`, `BackpackExportWrapper.vue`, `ImportCode.vue`, `ExportCode.vue`, `ExportText.vue`, or any export/import composable.
- Viewer code never imports from editor code.
- No new dependencies.
- The visible "Choices" heading is removed.
- Narrow screens must not have buttons beside the panel. The breakpoint is Tailwind `md` (768px).
- The vitest setup is node-only with no component testing, and this change adds no logic. Each task is proven by `yarn lint`, `yarn test`, `yarn check` (no new errors against the state before the task) and the listed browser checks.

## Review Focus

- A click on the dimmed page between or below the buttons closes the backpack; a text selection dragged out of a textarea and released outside does not.
- A short window (phone held sideways): the buttons, ✕ and drawer header stay reachable.
- A project with no backpack styling, or very few choices: the panel is still filled, with readable text.
- A code typed into Import survives folding and unfolding the drawer.
- Closing during an image export cancels it, and reopening shows no stale progress.

## Browser checks: setup

Run `yarn dev`, open the viewer, load `docs/samples/styling-test.json` from a file, open the backpack. Check at 1280×800 and 390×844. Save screenshots under `.playwright-mcp/` (ignored).

---

### Task 1: Headless shell, floating buttons, export status

**Files:**
- Create: `app/components/viewer/backpack/BackpackActions.vue`
- Create: `app/components/viewer/backpack/BackpackExportStatus.vue`
- Modify: `app/components/viewer/modal/BackpackModal.vue`

**Interfaces:**
- Produces `BackpackActions`: prop `isExporting: boolean`; emits `image`, `html`, `markdown`. It owns the Settings popover and reads the four switches from `useSettingRefs()`.
- Produces `BackpackExportStatus`: props `progress: { part: number; total: number } | null`, `failedImages: number`, `error: string | null`; emits `cancel`. Renders nothing when `progress` and `error` are null and `failedImages` is 0.

- [ ] **Step 1: Write `BackpackActions.vue`**

Four `Button`s, `rounded`, `severity="secondary"`, stacked with `flex flex-row md:flex-col gap-2`. Each has `v-tooltip` and the same text as `aria-label`:

| Icon class | Label | Behaviour |
|---|---|---|
| `iconify carbon--image` | Download Image | emits `image`, disabled when `isExporting` |
| `iconify carbon--html` | Download HTML | emits `html`, disabled when `isExporting` |
| `iconify carbon--markdown` | Download Markdown | emits `markdown` |
| `iconify carbon--settings` | Settings | toggles the popover |

Move the `Popover` and its four `ToggleSwitch` rows over unchanged (ids and labels included).

- [ ] **Step 2: Write `BackpackExportStatus.vue`**

Move the three messages over with their copy and roles unchanged ("Rendering part {part} of {total}", "Preparing …", Cancel, "{n} images could not be read and were replaced by a placeholder", "The export failed: {error}"), inside one card: `bg-surface-900 text-surface-0 rounded-lg shadow-lg p-3`.

- [ ] **Step 3: Rebuild the template of `BackpackModal.vue`**

`Dialog` as in `SearchModal.vue` / `ObjectModal.vue`: keep `v-model:visible`, `modal`, `dismissable-mask`, `draggable="false"`; add `block-scroll`, `aria-label="Backpack"`, `pt:mask:class="backdrop-blur-sm"`, and a root class that fills the window and drops the frame (`!w-full !h-full !max-h-full !border-0 !bg-transparent !shadow-none`). Content goes in `#container`:

- Grid with `p-2 md:p-4 gap-2 h-full`. Narrow: areas `"actions close" / "panel panel"`, rows `auto minmax(0,1fr)`. From `md`: one row `"actions panel close"`, columns `auto minmax(0,1fr) auto`.
- The transparent root now covers the mask, so `dismissable-mask` alone no longer closes on a click around the panel: add `@mousedown.self="isBackpackVisible = false"` on the grid, and keep the actions and close cells sized to their content (`self-start`) so empty space belongs to the grid.
- Close: rounded secondary `Button`, `iconify carbon--close`, `aria-label="Close"`.
- Panel: `relative flex flex-col min-h-0 overflow-hidden rounded-xl bg-surface-900`, holding a `flex-1 min-h-0 overflow-y-auto overflow-x-hidden` scroll area with `<BackpackView class="min-h-full p-4" :vertical-score="false" :show-title="false" …>`. `min-h-full` lands on `.backpack-container`, which carries the project's background.
- `BackpackExportStatus` is absolute at the top of the panel (`top-2 inset-x-2 z-10`).
- For now, the existing Import / Export block sits below `BackpackView` inside the scroll area (Task 2 moves it).

In the script, keep `downloadHtml`, `isExporting`, `display` and the cancel `watch`. Delete `isLoading`, `backpackRef`, `toggleSettings`, `settingsPopover` and the whole `<style>` block (its rules are dead or replaced).

- [ ] **Step 4: Verify**

Run: `yarn lint && yarn test && yarn check`
Expected: lint and tests pass; no new type errors.

Browser checks: no header or app frame around the panel; panel filled with the project background with no and with many choices; buttons left of the panel at 1280px and in a row above it at 390px; Settings switches work; each download produces a file; progress card appears during an image export; ✕, Escape and a click on the dimmed page close it.

- [ ] **Step 5: Commit**

```bash
git add app/components/viewer
git commit -m "feat(viewer): make the backpack modal headless with floating controls"
```

---

### Task 2: Save / Load drawer

**Files:**
- Create: `app/components/viewer/backpack/BackpackDrawer.vue`
- Modify: `app/components/viewer/modal/BackpackModal.vue`

**Interfaces:**
- Consumes: the panel from Task 1.
- Produces `BackpackDrawer`: no props or emits; renders `ImportCode`, `ExportCode`, `ExportText`.

- [ ] **Step 1: Write `BackpackDrawer.vue`**

- Root: `shrink-0 flex flex-col max-h-[50%] bg-surface-900 border-t border-surface-700`.
- Header: a full-width `<button type="button">` labelled "Save / Load", with `iconify carbon--chevron-up` when folded, `carbon--chevron-down` when open, and `aria-expanded`.
- Body: `min-h-0 overflow-y-auto p-4`, holding the layout moved from the modal (import and export code in one column, text export beside it from `lg`).
- State: `const isOpen = ref(false)`. Use `v-show`, not `v-if`, so a typed code survives folding. The dialog unmounts its content when closed, which makes the drawer start folded each time.

- [ ] **Step 2: Put it in the panel**

In `BackpackModal.vue`, replace the Import / Export block with `<BackpackDrawer />` as the panel's last child, after the scroll area. Drop the unused imports.

- [ ] **Step 3: Verify**

Run: `yarn lint && yarn test && yarn check`
Expected: lint and tests pass; no new type errors.

Browser checks, at both sizes and at 844×390: drawer starts folded, also after closing and reopening; open, it takes at most half the panel and scrolls inside; typed import code survives folding; Import Build shows its confirm dialog above the modal; both Copy buttons work; a text selection dragged out of a textarea onto the dimmed page does not close the backpack; all five Review Focus lines hold.

- [ ] **Step 4: Commit**

```bash
git add app/components/viewer
git commit -m "feat(viewer): fold save and load into a backpack drawer"
```
