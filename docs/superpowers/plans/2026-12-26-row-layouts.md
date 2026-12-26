# Row and Choice Layouts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Row templates and half-width rows work in the viewer, and choice side layouts size their image column to the image.

**Architecture:** `app/lib/viewer` picks a layout class from the stored template and whether an image will be shown. Components add that class; CSS does the layout with media queries (rows) and a container query (choices).

**Tech Stack:** Nuxt, Vue 3, TypeScript, SCSS, Vitest (node, no DOM), yarn 4.

**Spec:** `docs/superpowers/specs/2026-12-26-row-layouts-design.md`

## Global Constraints

- Logic goes in `app/lib`; components only apply it. Viewer code never imports editor code.
- Row templates: `1`/missing/unknown image top, `2` image **right**, `3` image **left**, `4` image bottom. Choice templates: `1` top, `2` image **left**, `3` image **right**.
- Templates may be stored as a number or a string.
- Row side layouts apply above 1000px window width. Choice side layouts apply when the card is at least 300px wide. Half-width rows apply above 1200px.
- Image column: only as wide as the image needs, at most 50%, lowered by `rowImageWidth` / `objectImageWidth` when under 50%, centred vertically, absent when no image is shown.
- The backpack's row layout is unchanged.
- Checks for every task: `yarn test` passes, `yarn nuxi typecheck` has 0 errors, `yarn lint` shows only the 2 existing errors (`EditorMenuBar.vue`, `vitest.config.ts`).

## Review Focus

- A numeric `template` (`2`, not `"2"`) lays out like the string. (Task 1 test)
- A side layout whose image is still lazy-loading has a zero-width column: the image must still load. (Task 2 browser check)
- A wide image with a fixed image height must not push the text column out of the card. (Task 2 browser check)
- A hidden row between two half-width rows leaves no gap. (Task 4 browser check)
- A side template on a row or choice with no image, or with images hidden, gives the text the full width. (Task 1 test)

## Browser checks

Use the running dev server if there is one (`lsof -iTCP:3000 -sTCP:LISTEN`), otherwise `yarn dev`. Load `docs/samples/layout-test.json` (made in Task 2) through "Upload Project". Delete any screenshots and `.playwright-mcp/` afterwards.

---

### Task 1: Layout classes and types

**Files:**
- Modify: `app/lib/viewer/choiceView.ts`, `app/lib/viewer/layout/rowLayout.ts`
- Modify: `app/lib/types/v1/index.ts`, `app/lib/import/schema/v1-format.ts`
- Test: `app/lib/viewer/choiceView.test.ts`, `app/lib/viewer/layout/rowLayout.test.ts`

**Interfaces:**
- Produces:
  - `objectTemplateClass(template: string | number, hasImage: boolean): string` → `obj-template-top | obj-template-left | obj-template-right`
  - `rowTemplateClass(template: string | number | undefined, hasImage: boolean): string` → `row-template-top | row-template-right | row-template-left | row-template-bottom`
  - `isHalfWidthRow(row: ProjectRow): boolean`
  - `ProjectRow.template?: string | number`, `ProjectRow.width?: boolean`, `ProjectObj.template: string | number`

- [ ] **Step 1: Write the failing tests**

In `choiceView.test.ts`, replace the "maps templates" test:

```typescript
  it.each([
    ['2', 'obj-template-left'],
    [2, 'obj-template-left'],
    [3, 'obj-template-right'],
    ['9', 'obj-template-top'],
  ])('maps template %j', (template, expected) => {
    expect(objectTemplateClass(template, true)).toBe(expected);
  });

  it('puts a side template on top when there is no image', () => {
    expect(objectTemplateClass('2', false)).toBe('obj-template-top');
  });
```

In `rowLayout.test.ts`:

```typescript
describe('rowTemplateClass', () => {
  it.each([
    ['1', 'row-template-top'],
    ['2', 'row-template-right'],
    [3, 'row-template-left'],
    ['4', 'row-template-bottom'],
    [undefined, 'row-template-top'],
    ['7', 'row-template-top'],
  ])('maps %j', (template, expected) => {
    expect(rowTemplateClass(template, true)).toBe(expected);
  });

  it('is image-top when there is no image', () => {
    expect(rowTemplateClass('2', false)).toBe('row-template-top');
  });
});

describe('isHalfWidthRow', () => {
  it('follows the row width flag', () => {
    expect(isHalfWidthRow(row({ width: true }))).toBe(true);
    expect(isHalfWidthRow(row({ width: false }))).toBe(false);
    expect(isHalfWidthRow(row({}))).toBe(false);
  });
});
```

Add `rowTemplateClass` and `isHalfWidthRow` to the existing import.

- [ ] **Step 2: Run** `yarn vitest run app/lib/viewer` — Expected: FAIL (`rowTemplateClass is not a function`, numeric templates map to top).

- [ ] **Step 3: Implement** the three functions and types. Compare `String(template)`. In the zod schema, `template` is `z.union([z.string(), z.number()])` (optional on rows) and `width` is `z.boolean().optional()`. In `ViewProjectObj.vue`, pass `hasImage` to `objectTemplateClass`: a computed that is true when `obj.image` is non-empty and `display?.hideObjectImages` is off; use the same computed for the image container's `v-if`.

- [ ] **Step 4: Run the Global Constraints checks.** Expected: all pass. `app/lib/import/project.ts` still typechecks.

- [ ] **Step 5: Commit** `feat(viewer): pick row and choice layout classes`

---

### Task 2: Choice side layouts

**Files:**
- Modify: `app/components/viewer/ViewProjectObj.vue`
- Create: `docs/samples/layout-test.json`

**Interfaces:**
- Consumes: the `obj-template-*` class from Task 1.

- [ ] **Step 1: Make the sample project.** Start from `docs/samples/styling-test.json`; keep one point type and the styling, with `objectImgObjectFillIsOn: false`. Images are inline SVG data URIs. Rows:
  1. choices, `objectWidth: "col-md-4"`: template `2` with a 600×400 image; template `3` (numeric) with a 600×400 image; template `2` with an 80×80 image; template `2` and template `3` with no image; template `1` with an image; template `2` with a private style `objectImgObjectFillIsOn: true`, height `140`, and a 1600×200 image.
  2. the same template `2` choice in a `col-md-2` row.
- [ ] **Step 2: Lay out the card.** Wrap `.obj-header` and `.obj-content` in `<div class="obj-body">`, which is `display: contents` by default, so the top layout is as before. Make `.project-obj` a named inline-size container (`obj-card`). Put the left/right rules inside `@container obj-card (min-width: 300px)`; outside it they render as top. Inside:
  - columns `fit-content(min(50%, var(--obj-image-width, 100%))) 1fr` (mirrored for right), one row, `align-items: center`, `align-content: start`
  - `.obj-body` becomes a flex column in the other column
  - image wrappers and `img.image`: `width: auto; max-width: 100%`, height still from `--obj-img-object-height`
- [ ] **Step 3: Browser check** at 1280px width. Expected: the 80×80 image renders 80px wide; the 600×400 ones take at most half the card and load on first view; no-image cards give the text the full width; the 1600×200 card stays inside its borders; the `col-md-2` card is image-top; the "More …" control still appears on a card with an addon. Also open the backpack with a side-template choice selected: same layout. Compare `docs/samples/styling-test.json` before and after: top-layout cards look the same.
- [ ] **Step 4: Run the Global Constraints checks.**
- [ ] **Step 5: Commit** `feat(viewer): size the choice image column to the image`

---

### Task 3: Row templates

**Files:**
- Modify: `app/components/viewer/ViewProjectRow.vue`
- Modify: `docs/samples/layout-test.json`

**Interfaces:**
- Consumes: `rowTemplateClass` from Task 1.

- [ ] **Step 1: Add sample rows:** templates `2`, `3`, `4` with a 600×300 image and a title and text; template `3` with no image; template `2` with a 100×100 image and no title or text.
- [ ] **Step 2: Wrap the image and header** in `<div class="row-intro" :class="rowTemplateClass(row.template, hasImage)">`, where `hasImage` is true when `row.image` is non-empty and `display?.hideRowImages` is off (use it for the image's `v-if` too). Styles, all scoped under `.row-intro`:
  - default: flex column, as today
  - `.row-template-bottom`: `column-reverse`
  - `@media (min-width: 1001px)`, left and right: grid, columns `fit-content(min(50%, var(--row-image-width, 100%))) 1fr` (mirrored for right, using `grid-template-areas`), `align-items: center`; `.row-image` and its `img.image` get `width: auto; max-width: 100%`
- [ ] **Step 3: Browser check.** Expected at 1280px: `2` image right, `3` image left, `4` image below the text, the image-less row's text spans the width, the header-less row shows its image. At 900px: `2` and `3` look like `1`, `4` stays bottom. Choices are below in every case, and the image keeps its border and corner radius.
- [ ] **Step 4: Run the Global Constraints checks.**
- [ ] **Step 5: Commit** `feat(viewer): support row templates`

---

### Task 4: Half-width rows and parity notes

**Files:**
- Modify: `app/components/viewer/ViewProjectRow.vue`, `app/components/viewer/ProjectView.vue`
- Modify: `docs/samples/layout-test.json`, `docs/feature-parity.md`

**Interfaces:**
- Consumes: `isHalfWidthRow` from Task 1.

- [ ] **Step 1: Add sample rows:** three consecutive rows with `width: true`, the middle one with a requirement on a choice; then a full row; then a single half row.
- [ ] **Step 2: Lay out the rows.** `.rows` becomes `flex-direction: row; flex-wrap: wrap; width: 100%`. `.project-row-wrapper` gets `half-width` from `isHalfWidthRow` and `hidden` (`display: none`) when the row's requirements fail; above 1200px `half-width` is `flex: 0 0 50%; max-width: 50%; min-width: 0`.
- [ ] **Step 3: Browser check** at 1280px. Expected: with the requirement unmet, the first and third half rows share a line; once met, the first two share a line and the third starts the next; the single half row sits left. At 1100px all rows are full width. Search results still jump to a row. Full-width rows in `styling-test.json` are as wide as before.
- [ ] **Step 4: Update `docs/feature-parity.md`:** "Row layout" and "Half-width rows" to viewer `[Done]`; recount the Layout heading (viewer 9/9) and the viewer total; set "Last reviewed".
- [ ] **Step 5: Run the Global Constraints checks.**
- [ ] **Step 6: Commit** `feat(viewer): support half-width rows`
