# Viewer Styling Support Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every V1 style setting in the spec has a visible effect in the viewer.

**Architecture:** The Handlebars template in `engine.ts` becomes typed objects keyed by CSS variable name, built from small value helpers. The generators still emit one CSS block per selector, injected as now through `DynamicStyles`; components only add the CSS that consumes the variables.

**Tech Stack:** Nuxt, Vue 3, TypeScript, Vitest (node environment, no DOM), SCSS.

**Spec:** `docs/superpowers/specs/2026-12-26-viewer-styling-design.md`

## Global Constraints

- Viewer only. Logic goes in `app/lib`; components only wrap it. Never import from editor code.
- Not a 100% visual match with legacy. Spacing, layout and defaults stay ours.
- Projects are loaded with `JSON.parse` without validation: any setting can be absent. Absent means "off" and never produces `undefined` or `NaN` in the CSS.
- New V1 type fields are optional (`?`) and `.optional()` in `app/lib/import/schema/v1-format.ts`.
- Image URLs are quoted in CSS. No other sanitising.
- Do not compute styles per choice in components.
- No row button padding, row templates, half-width rows, web font loading, or backpack modal changes (including `backPackWidth`).
- A project that looks fine today keeps its readability and its selected/blocked indication.
- Branch: `feat/viewer-styling`. Test with `yarn test`, lint with `yarn lint`.
- End commit messages with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

1. An old project missing most settings: no `undefined`/`NaN`, choices stay readable (Task 1).
2. A filter switched on with value `0` (e.g. opacity 0) is applied, while a switched-on filter with no value is skipped (Task 2).
3. Gradient or background switched on with an empty string: no `linear-gradient()` or `url("")` (Task 3).
4. Image URLs containing quotes, spaces or parentheses still load (Task 3).
5. Numbers stored as strings (`"5"`) behave like numbers (Task 1).

## File Structure

All paths are under `app/`.

| File | Responsibility |
|---|---|
| `lib/viewer/style/values.ts` (new) | Pure helpers: one setting or setting group → CSS value |
| `lib/viewer/style/variables.ts` (new) | `projectVariables`, `rowVariables`, `objVariables` |
| `lib/viewer/style/engine.ts` | Generators: selector + variables → CSS block |
| `lib/viewer/style/pointStyle.ts` (new) | Point type colour for a score label |
| `components/viewer/style/StyleProject.vue` | All CSS that consumes the variables |
| `components/viewer/style/StyleRow.vue` | Private row block for any container selector |

---

### Task 1: TypeScript style engine

**Files:**
- Create: `lib/viewer/style/values.ts`, `lib/viewer/style/variables.ts`, `lib/viewer/style/engine.test.ts`, `lib/viewer/style/values.test.ts`
- Modify: `lib/viewer/style/engine.ts`, `lib/types/v1/styles.ts`, `lib/import/schema/v1-format.ts`, `components/viewer/ViewProjectRow.vue:10`, `package.json` (drop `handlebars` if `grep -rn handlebars app` is then empty)

**Interfaces — Produces:**

```ts
// values.ts
type Settings = object;
num(s: Settings, key: string): number | undefined      // accepts numeric strings
length(s: Settings, key: string, unit: string): string // '5px', or 'initial' if absent
text(s: Settings, key: string): string                 // value, or 'initial' if absent/''
font(s: Settings, key: string): string                 // JSON.stringify'd, or 'initial'
color(value: unknown): string | undefined              // string or { hex }
border(s: Settings, prefix: string): string            // `${prefix}IsOn|Width|Style|Color`, else 'none'
borderRadius(s: Settings, prefix: string): string      // `${prefix}Radius{TopLeft,TopRight,BottomRight,BottomLeft}`
// variables.ts
type Variables<T> = Record<`--${string}`, (s: T) => string>;
// engine.ts — public API unchanged: ProjectStylesGen, RowStylesGen, ObjStylesGen, createStyles
```

`borderRadius` multiplies each corner by 10 (legacy appends a `0`), uses `px` when `${prefix}RadiusIsPixels` else `%`, treats a missing corner as 0, and returns `initial` when all four are missing.

- [ ] **Step 1: Record current output.** In `engine.test.ts`, write a fixture `RowStyles & ProjectStyles` setting every field the current template reads, and a helper `vars(css): Record<string, string>` that parses `--name: value;` pairs. Tests `keeps project variables`, `keeps row variables`, `keeps obj variables` use `toMatchSnapshot()`. A test `wraps blocks in the same selectors` asserts `.project-row:not(.hasPrivateStyling)`, `#row-a .project-row` and `#obj-b .project-obj` appear for the `global` and `container` options.
- [ ] **Step 2: Run** `yarn test lib/viewer/style` — Expected: PASS, snapshot written. Commit `test: record viewer style output`.
- [ ] **Step 3: Write failing tests** in `values.test.ts` and `engine.test.ts`:

```ts
expect(borderRadius({ objectBorderRadiusTopLeft: '2', objectBorderRadiusIsPixels: true }, 'objectBorder'))
  .toBe('20px 0px 0px 0px');
expect(borderRadius({}, 'objectBorder')).toBe('initial');
expect(length({ rowMargin: '5' }, 'rowMargin', '%')).toBe('5%');
expect(border({ rowBorderIsOn: true }, 'rowBorder')).toBe('none'); // no width/style/colour
// engine: empty settings for all three generators
expect(css).not.toMatch(/undefined|NaN/);
// engine: the legacy spelling
expect(vars(rowCss({ rowOverflowIsOn: true }))['--row-overflow']).toBe('hidden');
```

- [ ] **Step 4: Run** — Expected: FAIL (`values.ts` missing).
- [ ] **Step 5: Implement** `values.ts` and `variables.ts`; `gen()` walks `Object.entries(variables)`. Rename `rowOverFlowIsOn` → `rowOverflowIsOn` in types and schema (schema: `.optional()`). In `ViewProjectRow.vue` rename class `hasPrivateStyle` → `hasPrivateStyling`.
- [ ] **Step 6: Run** `yarn test && yarn lint` — Expected: PASS with the Step 1 snapshot unchanged (update the fixture's overflow key only).
- [ ] **Step 7: Commit** `refactor: build viewer styles in TypeScript`

### Task 2: Filters and shadows

**Files:** Modify `values.ts`, `variables.ts`, `styles.ts`, `v1-format.ts`, `StyleProject.vue`; test `values.test.ts`, `engine.test.ts`

**Interfaces — Produces:**

```ts
filters(s: Settings, prefix: 'selFilter' | 'reqFilter'): string[]
dropShadow(s: Settings, prefix: 'row' | 'object'): string[]  // `${prefix}DropShadow{IsOn,H,V,Blur,Color}`
filterValue(...parts: string[][]): string                    // space-joined, or 'none'
```

Filter order and units: `Blur` blur(px), `Bright` brightness(%), `Cont` contrast(%), `Gray` grayscale(%), `Hue` hue-rotate(deg), `Invert` invert(%), `Opac` opacity(%), `Satur` saturate(no unit), `Sepia` sepia(%). Each needs `${prefix}${Name}IsOn` and a value at `${prefix}${Name}`.

Variables:

| Variable | Value |
|---|---|
| `--obj-filter` | object shadow |
| `--obj-selected-filter` | object shadow + selected filters |
| `--obj-disabled-filter` | object shadow + blocked filters |
| `--obj-addon-disabled-filter` | blocked filters only |
| `--row-filter` | row shadow |

- [ ] **Step 1: Write failing tests**

```ts
expect(filters({ selFilterBlurIsOn: true, selFilterBlur: 2, selFilterSaturIsOn: true, selFilterSatur: 3 }, 'selFilter'))
  .toEqual(['blur(2px)', 'saturate(3)']);
expect(filters({ reqFilterOpacIsOn: true, reqFilterOpac: 0 }, 'reqFilter')).toEqual(['opacity(0%)']);
expect(filters({ reqFilterOpacIsOn: true }, 'reqFilter')).toEqual([]);
expect(dropShadow({ objectDropShadowIsOn: true, objectDropShadowH: 1, objectDropShadowV: 2,
  objectDropShadowBlur: 3, objectDropShadowColor: '#000' }, 'object'))
  .toEqual(['drop-shadow(1px 2px 3px #000)']);
// with that shadow and reqFilterGray 50 on:
expect(v['--obj-disabled-filter']).toBe('drop-shadow(1px 2px 3px #000) grayscale(50%)');
expect(v['--obj-addon-disabled-filter']).toBe('grayscale(50%)');
```

- [ ] **Step 2: Run** `yarn test lib/viewer/style` — Expected: FAIL.
- [ ] **Step 3: Implement** the helpers, variables and optional fields. In `StyleProject.vue` add `filter: var(--obj-filter)` to `.project-obj.obj-default` (before `&.selected`) and `filter: var(--row-filter)` to `.row-header`.
- [ ] **Step 4: Run** `yarn test && yarn lint` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(viewer): support choice filters and drop shadows`

### Task 3: Backgrounds and gradients

**Files:** Modify `values.ts`, `variables.ts`, `engine.ts`, `styles.ts`, `v1-format.ts`, `StyleProject.vue`; test as above

**Interfaces — Produces:**

```ts
cssUrl(value: unknown): string | undefined   // url("…"), escaping \ " and newlines; undefined if absent/''
gradient(s: Settings, isOnKey: string, valueKey: string): string | undefined  // linear-gradient(value)
```

| Variable | Value (first defined, else `none`) |
|---|---|
| `--project-bg-image` | `backgroundImage` |
| `--row-body-bg-image` / `--row-body-bg-color` | private row blocks only: `backgroundImage` / `backgroundColor` (`initial` in the global block) |
| `--row-bg-image` | row gradient, `rowBackgroundImage` |
| `--obj-bg-image` | object gradient, `objectBackgroundImage` |
| `--obj-selected-bg-image` | `objectGradientOnSelect` if `objectGradientIsOn` (no image fallback, as legacy) |
| `--obj-disabled-bg-image` | `objectGradientOnReq` if `objectGradientIsOn`, else `objectBackgroundImage` |

`ProjectStylesGen` selector becomes `.project, .backpack-container`.

- [ ] **Step 1: Write failing tests**

```ts
expect(cssUrl('a "b" (c).png')).toBe('url("a \\"b\\" (c).png")');
expect(cssUrl('')).toBeUndefined();
expect(gradient({ rowGradientIsOn: true, rowGradient: '' }, 'rowGradientIsOn', 'rowGradient')).toBeUndefined();
// gradient wins over image
expect(v['--obj-bg-image']).toBe('linear-gradient(to right, red, blue)');
// image set, gradient off
expect(v['--obj-selected-bg-image']).toBe('none');
expect(v['--obj-disabled-bg-image']).toBe('url("bg.png")');
```

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** Consume each variable as `background-image` with `background-repeat: repeat`: `.project` rules, `.project-row` (body), `.row-header`, `.project-obj.obj-default` and its `.selected` / `.disabled`.
- [ ] **Step 4: Run** `yarn test && yarn lint` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(viewer): support background images and gradients`

### Task 4: Images, borders, overflow, text and multi-choice

**Files:** Modify `variables.ts`, `styles.ts`, `v1-format.ts`, `StyleProject.vue`, `components/viewer/ProjectObjMulti.vue`; test `engine.test.ts`

| Variable | Value |
|---|---|
| `--obj-img-border` | `border(s, 'objectImgBorder')` |
| `--obj-img-border-radius` | `borderRadius(s, 'objectImgBorder')` |
| `--obj-img-overflow` | `hidden` if `objectImgOverflowIsOn` else `visible` |
| `--row-img-border-radius` | `borderRadius(s, 'rowImgBorder')` |
| `--obj-overflow` | `hidden` if `objectOverflowIsOn` else `visible` |
| `--obj-multi-font` / `--obj-multi-size` | `multiChoiceTextFont` / `multiChoiceTextSize` (%) |

Changes to existing values: `--obj-image-width` falls back to `100%`; `--obj-img-object-fit` falls back to `contain`; `--obj-img-object-height` applies only when `objectImgObjectFillIsOn`.

- [ ] **Step 1: Write failing tests** for each row above, plus `{ objectImgObjectFillHeight: '200' }` with the toggle off → `--obj-img-object-height: auto`, and empty settings → `--obj-image-width: 100%`, `--obj-img-object-fit: contain`.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** the variables, then the CSS:
  - Choice images have class `image` inside `.obj-image-container`; nothing has `.obj-image` there. Retarget the existing `.obj-image` rule to `.obj-image-container img.image` (keep `.obj-image` for `ViewDetails.vue`) and add border, radius and overflow.
  - `.row-image` gets `border-radius`.
  - `font-family: var(--obj-score-font) sans-serif` → `var(--obj-score-font), sans-serif`.
  - `.project-obj.obj-default` gets `overflow: var(--obj-overflow, hidden)`; the scoped `overflow: hidden` in `ViewProjectObj.vue` must not override it. `.project-obj-content` keeps its own clipping.
  - `.obj-select-multi`: font, size, `color: var(--obj-score-color)`. In `ProjectObjMulti.vue` replace the green/gray classes with `opacity-40` when the button is at its limit (`<= min` for minus, `>= max` for plus).
- [ ] **Step 4: Run** `yarn test && yarn lint` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(viewer): support image borders, overflow and multi-choice text`

### Task 5: Score strip and point types

**Files:**
- Create: `lib/viewer/style/pointStyle.ts`, `lib/viewer/style/pointStyle.test.ts`
- Modify: `variables.ts`, `engine.ts`, `styles.ts`, `types/v1/index.ts`, `v1-format.ts`, `StyleProject.vue`, `ViewScoreStatus.vue`, `ViewScore.vue`

**Interfaces — Produces:**

```ts
// types/v1: PointType gains pointColorsIsOn?, positiveColor?, negativeColor? (string | { hex: string })
scoreColor(value: number, pointType: PointType | undefined): string | undefined
```

`ProjectStylesGen` also emits a `.score-strip` block: `--bar-font`, `--bar-size` (px), `--bar-color`, `--bar-margin` (px), `--bar-padding` (px), `--bar-bg-color`, `--bar-text-margin` (px), `--bar-text-padding` (px), `--bar-pos-color`, `--bar-neg-color`, from the `bar*` settings. Colours go through `color()`.

- [ ] **Step 1: Write failing tests.** Legacy polarity: a negative raw value takes `positiveColor`.

```ts
const pt = { pointColorsIsOn: true, positiveColor: { hex: '#0f0' }, negativeColor: { hex: '#f00' } } as PointType;
expect(scoreColor(-5, pt)).toBe('#0f0');
expect(scoreColor(5, pt)).toBe('#f00');
expect(scoreColor(5, { ...pt, pointColorsIsOn: false })).toBeUndefined();
expect(scoreColor(5, undefined)).toBeUndefined();
// engine
expect(v['--bar-pos-color']).toBe('#0f0'); // from barPointPos: { hex: '#0f0' }
```

- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement.** `ViewScoreStatus`: root gets `score-strip` (margin, padding, background); each entry gets the text variables; the value span gets class `positive` when `value >= 0` else `negative`. `ViewScore`: inline `color` from `scoreColor`, and when `iconIsOn` and `image`, an `<img>` sized `iconWidth`×`iconHeight` px, after the text if `imageOnSide` else before; beside the text if `imageSidePlacement`, else stacked above/below.
- [ ] **Step 4: Run** `yarn test && yarn lint` — Expected: PASS.
- [ ] **Step 5: Commit** `feat(viewer): support score strip styling, point colours and icons`

### Task 6: Backpack

**Files:** Modify `components/viewer/style/StyleRow.vue`, `ViewProjectRow.vue`, `backpack/BackpackView.vue`, `ViewProjectObj.vue`

**Interfaces — Produces:** `StyleRow` props become `{ styles: RowStyles; container: string }`.

- [ ] **Step 1:** `ViewProjectRow` passes ``:container="`#row-${row.id}`"``.
- [ ] **Step 2:** In `BackpackView`, each entry becomes `div.pack-row#pack-row-<packRow.id>` containing `div.project-row` (with `hasPrivateStyling` when private), with `StyleRow` for private rows and container `#pack-row-<id>`. Heading: row image (`ViewImage.row-image`), then `div.row-header` with `.row-title` and, if present, `.row-text` (both through `formatText`), then `RowScores`. Drop `text-primary` from the title so row colours show.
- [ ] **Step 3:** In `ViewProjectObj`, apply `selected` in the backpack too (remove `&& !isInBackpack`).
- [ ] **Step 4: Run** `yarn test && yarn lint`, then `yarn dev`: load `docs/tmp/project-v17.json`, select choices, open the backpack. Expected: headings and choices follow project styles; no layout breakage; Download HTML shows the same.
- [ ] **Step 5: Commit** `feat(viewer): apply row styles in the backpack`

### Task 7: Test project, visual check and tracker

**Files:**
- Create: `docs/samples/styling-test.json`, `app/lib/viewer/style/sample.test.ts`
- Modify: `docs/feature-parity.md`

- [ ] **Step 1: Write the sample.** A loadable V1 project with: every setting in the spec's "Settings in scope" and "Added by my judgement" on at project level; one private row and one private choice with visibly different values; a blocked choice, a multi-select choice, a choice with an addon, images on a row and a choice (small data URIs), two point types (one with colours and icon), and a backpack row.
- [ ] **Step 2: Test it** in `sample.test.ts`: for the sample's project, row and choice styling, no generated variable is `initial`, `none` or contains `undefined` (allow-list the global `--row-body-bg-*`). Run `yarn test` — Expected: PASS.
- [ ] **Step 3: Check in the browser** (`yarn dev`), both the sample and `docs/tmp/project-v17.json`: project view, backpack, search results, choice details, image and HTML export. For every setting row in the spec, confirm a visible effect; fix any that has none, with a failing test first where the cause is in `lib`.
- [ ] **Step 4: Check toggle speed** in the large sample against `master` with the browser performance panel. Expected: no noticeable difference.
- [ ] **Step 5: Update `docs/feature-parity.md`:** scope note (styling support is in scope, pixel fidelity is not), retag the styling and point-type rows from what Step 3 showed, recount headers and the overall line, set "Last reviewed".
- [ ] **Step 6: Commit** `docs: record viewer styling parity`
