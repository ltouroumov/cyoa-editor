# Backpack Export Rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Image and HTML exports of the backpack that complete at any build size.

**Architecture:** Both exports draw the existing backpack components into a 2000px-wide hidden iframe (the "stage") and wait for every image source to resolve. HTML export serializes the stage into one file. Image export measures the stage into blocks, plans parts, clones each part, turns its images into data URLs, captures it to PNG, and zips the parts.

**Tech Stack:** Nuxt 4, Vue 3, Vitest (node environment), `fflate`, and one of `modern-screenshot` / `@zumer/snapdom` / `html-to-image` (chosen in Task 4).

**Spec:** `docs/superpowers/specs/2026-12-28-backpack-export-design.md`

## Global Constraints

- Image width 2000px on every device; parts at most about 8000px tall.
- Cuts fall only between lines of cards; a row header is never left at the bottom of a part.
- At most one part's pixels and embedded images are held at a time.
- File names: `backpack-<yyyy-MM-dd>.png`, `.zip`, `.html`; zip entries `backpack-01.png`, `backpack-02.png`, …
- Both exports follow "hide images", "hide text" and "show disabled addons"; with "hide remote images" on, no remote images.
- Logic in `app/lib/viewer` (no imports from composables); DOM and component work in composables/components; viewer code never imports editor code.
- Before each commit: `yarn test`, `yarn lint` and `yarn check` pass (note any failure that already exists on `master`).
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>`.

## Review Focus

1. A large row starting near the end of a part: its header moves to the next part (Task 1 test).
2. An empty backpack or a title-only build: one valid file, no crash (Task 1 test, Task 5 check).
3. CSS image URLs containing spaces, quotes or parentheses: rewritten intact (Task 2 test).
4. Pressing an export button twice, or Cancel then export again: one export runs, no leftover iframe (Task 5 check).
5. A build with hundreds of notes: the notes are a single block, so they get their own part and are scaled down, not cut off (Task 1 test, Task 5 check).

## Test build

`docs/tmp/project-v17.json` is the large project. To make a large build code, then paste it into Backpack → Import:

```bash
python3 -I -c 'import json;d=json.load(open("docs/tmp/project-v17.json"));d=d.get("data",d);print(",".join([o["id"] for r in d["rows"] for o in r["objects"]][:1500]))'
```

---

### Task 1: Part planning

**Files:**
- Create: `app/lib/viewer/backpackExport/parts.ts`
- Test: `app/lib/viewer/backpackExport/parts.test.ts`

**Interfaces:**
- Produces:
  - `type Box = { top: number; bottom: number; item: number }`
  - `type Block = { top: number; bottom: number; items: number[]; keepWithNext: boolean }`
  - `groupLines(boxes: Box[]): Block[]` (boxes whose vertical ranges overlap form one line; `keepWithNext: false`)
  - `planParts(blocks: Block[], maxHeight: number): Block[][]` (blocks in document order; a part's height is last `bottom` minus first `top`)
  - `partScale(width: number, height: number): number` (≤ 1; keeps area ≤ 16_000_000 and each side ≤ 16_384)

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest';

import { groupLines, partScale, planParts, type Block } from './parts';

const block = (top: number, bottom: number, keepWithNext = false): Block => ({
  top,
  bottom,
  items: [top],
  keepWithNext,
});
const tops = (parts: Block[][]) => parts.map((p) => p.map((b) => b.top));

describe('groupLines', () => {
  it('joins boxes that overlap vertically', () => {
    const lines = groupLines([
      { item: 0, top: 0, bottom: 100 },
      { item: 1, top: 0, bottom: 140 },
      { item: 2, top: 140, bottom: 200 },
    ]);
    expect(lines.map((l) => [l.top, l.bottom, l.items])).toEqual([
      [0, 140, [0, 1]],
      [140, 200, [2]],
    ]);
  });
});

describe('planParts', () => {
  it('cuts between blocks', () => {
    const blocks = [block(0, 40), block(40, 80), block(80, 120)];
    expect(tops(planParts(blocks, 100))).toEqual([[0, 40], [80]]);
  });
  it('moves a row header on with its first line', () => {
    const blocks = [block(0, 70), block(70, 80, true), block(80, 130)];
    expect(tops(planParts(blocks, 100))).toEqual([[0], [70, 80]]);
  });
  it('gives an oversized block its own part', () => {
    const blocks = [block(0, 10), block(10, 500), block(500, 510)];
    expect(tops(planParts(blocks, 100))).toEqual([[0], [10], [500]]);
  });
  it('keeps every block exactly once', () => {
    const blocks = Array.from({ length: 1000 }, (_, i) =>
      block(i * 30, i * 30 + 30, i % 7 === 0),
    );
    expect(planParts(blocks, 100).flat()).toEqual(blocks);
  });
  it('plans nothing for no blocks', () => {
    expect(planParts([], 100)).toEqual([]);
  });
});

describe('partScale', () => {
  it('leaves a normal part alone', () => {
    expect(partScale(2000, 8000)).toBe(1);
  });
  it('shrinks a part the canvas cannot hold', () => {
    const s = partScale(2000, 40_000);
    expect(2000 * s * 40_000 * s).toBeLessThanOrEqual(16_000_000);
    expect(40_000 * s).toBeLessThanOrEqual(16_384);
  });
});
```

- [ ] **Step 2: Run** `yarn test parts` — expected: FAIL, cannot resolve `./parts`.
- [ ] **Step 3: Implement the signatures above.** A header followed by an oversized block stays with that block.
- [ ] **Step 4: Run** `yarn test parts` — expected: PASS.
- [ ] **Step 5: Commit** `feat(viewer): plan backpack export parts`

---

### Task 2: Export image sources, CSS URLs and file names

**Files:**
- Create: `app/lib/viewer/backpackExport/sources.ts`, `app/lib/viewer/backpackExport/fileNames.ts`
- Test: `app/lib/viewer/backpackExport/sources.test.ts`, `fileNames.test.ts`

**Interfaces:**
- Consumes: `isCacheable`, `isUrl`, `resolveUrl` from `~/lib/shared/url`.
- Produces:
  - `type HtmlImageSource = { kind: 'src'; src: string } | { kind: 'cached' } | { kind: 'omit' }`
  - `htmlImageSource(image: string, ctx: { isOriginLocal: boolean; hideRemoteImages: boolean; baseUrl: string }): HtmlImageSource`
  - `rewriteCssUrls(css: string, replace: (url: string) => string): string` (skips `data:`, `blob:` and `#…`; output is always `url("…")` with `\` and `"` escaped)
  - `isFontUrl(url: string): boolean` (`woff`, `woff2`, `ttf`, `otf`, `eot`, query string ignored)
  - `exportFileName(ext: 'png' | 'zip' | 'html', date: Date): string`
  - `partFileName(index: number, total: number): string` (0-based index; at least two digits)

- [ ] **Step 1: Write the failing tests**

```ts
const ctx = { isOriginLocal: false, hideRemoteImages: false, baseUrl: 'https://app/x/' };

it.each([
  ['data:image/png;base64,AA==', ctx, { kind: 'src', src: 'data:image/png;base64,AA==' }],
  ['https://h/a.png', ctx, { kind: 'src', src: 'https://h/a.png' }],
  ['img/a.png', ctx, { kind: 'src', src: 'https://app/x/img/a.png' }],
  ['img/a.png', { ...ctx, isOriginLocal: true }, { kind: 'cached' }],
  ['https://h/a.png', { ...ctx, hideRemoteImages: true }, { kind: 'omit' }],
  ['img/a.png', { ...ctx, hideRemoteImages: true }, { kind: 'omit' }],
  ['', ctx, { kind: 'omit' }],
])('htmlImageSource(%s)', (image, c, expected) => {
  expect(htmlImageSource(image, c)).toEqual(expected);
});

it('rewrites quoted and bare URLs, leaving data URLs', () => {
  const css = `a{b:url("x (1).png")}c{d:url(y.png)}e{f:url(data:image/png;base64,AA==)}`;
  expect(rewriteCssUrls(css, (u) => `https://h/${u}`)).toBe(
    `a{b:url("https://h/x (1).png")}c{d:url("https://h/y.png")}e{f:url(data:image/png;base64,AA==)}`,
  );
});
it('escapes quotes in the replacement', () => {
  expect(rewriteCssUrls('a{b:url(y)}', () => 'a"b')).toBe('a{b:url("a\\"b")}');
});

it('names files', () => {
  const day = new Date(2026, 11, 28);
  expect(exportFileName('zip', day)).toBe('backpack-2026-12-28.zip');
  expect(partFileName(0, 12)).toBe('backpack-01.png');
  expect(partFileName(99, 120)).toBe('backpack-100.png');
  expect(partFileName(0, 120)).toBe('backpack-001.png');
});
```

- [ ] **Step 2: Run** `yarn test backpackExport` — expected: the two new files FAIL to resolve.
- [ ] **Step 3: Implement.** The CSS matcher must handle escaped quotes inside quoted URLs, as `cssUrl` in `lib/viewer/style/values.ts` writes them. Use `date-fns` `format`.
- [ ] **Step 4: Run** `yarn test backpackExport` — expected: PASS.
- [ ] **Step 5: Commit** `feat(viewer): rules for exported image sources and file names`

---

### Task 3: The stage and the HTML download

**Files:**
- Create: `app/composables/viewer/useBackpackStage.ts`, `app/composables/viewer/backpackImageSource.ts`
- Modify: `app/composables/viewer/useBackpackRender.ts`, `app/components/viewer/ViewImage.vue`, `app/components/viewer/ViewProjectObj.vue`, `app/components/viewer/backpack/BackpackExportWrapper.vue`, `app/components/viewer/modal/BackpackModal.vue`, `app/lib/viewer/render.ts`
- Delete: `public/export.html`

**Interfaces:**
- Consumes: Task 2.
- Produces:
  - `type ImageSourceFn = (element: HasImage & { isPlayerPicture?: boolean }) => Promise<string | null>`; `ImageSourceKey: InjectionKey<ImageSourceFn>`
  - `useBackpackStage(): { createStage(source: ImageSourceFn): Promise<Stage> }`
  - `type Stage = { doc: Document; root: HTMLElement; settle(): Promise<void>; dispose(): void }`
  - `useBackpackRender()` returns `exportToHtml(): Promise<void>` (and keeps `exportToImage` until Task 5)

- [ ] **Step 1: Make rendering deterministic.**
  - `ViewImage` injects `ImageSourceKey`, defaulting to `loadImageSrc`. When `alwaysEnable`, it loads at once (immediate watch) instead of waiting for intersection.
  - `ViewProjectObj` imports `ViewAddon` statically instead of `LazyViewAddon`.
  - `BackpackExportWrapper` takes an `imageSource` prop and `provide`s it, and sets `hideDisabledAddons: !showDisabledAddonsInBackpack.value` (today it is always `true`).
- [ ] **Step 2: Build the stage.** An off-screen iframe (no `src`, width `2000px`, `position: fixed; left: -10000px`), `dark-theme` on `<html>`, styles copied from the app document. Render the wrapper with `vNode.appContext = useNuxtApp().vueApp._context`, so global components and plugins resolve. `settle()` awaits every promise the source function returned, then `nextTick`, `img.decode()` on each image (ignoring rejections) and `doc.fonts.ready`. `dispose()` unmounts with `render(null, …)` and removes the iframe.
  - In `copyStyles`, a sheet whose `cssRules` throws (cross-origin) becomes a `<link>` to its `href`; every copied rule's URLs are made absolute with `rewriteCssUrls` against `sheet.href ?? document.baseURI`.
- [ ] **Step 3: Implement `exportToHtml`.** Source function: `htmlImageSource`; `cached` reads through `resolveImage` + `imageToDataUrl`, else `null`; player pictures are returned unchanged unless remote and hidden. After `settle()`, make `a[href]` and `img[src]` absolute, set `loading="lazy"` on images, serialize `<!DOCTYPE html>` + `documentElement.outerHTML` with `<meta charset="utf-8">` and a `viewport` meta, and `downloadBlob` it as `exportFileName('html', new Date())`. Dispose in `finally`. Remove `openWindow` and `export.html`; `loadFrame` goes once the image export also uses the stage.
  - With "hide remote images" on, both exports also remove remote `img[src]` inside project text, which the source function never sees (do this in `settle()`).
  - Temporarily point the old `exportToImage` at `createStage(loadImageSrc)`.
- [ ] **Step 4: Verify in the browser** (`yarn dev`, load the V17 project, import the test build). Download HTML; open the file from disk with the dev server stopped. Expected: every selected choice, row headers, styling, notes and addons; remote images show (connection on); no `http://localhost` URL in the file (`grep -c localhost` prints 0).
  - Repeat with "Hide Images", then "Show Disabled Addons" on. With "hide remote images" on, `grep -c 'src="http'` prints 0.
- [ ] **Step 5: Commit** `fix(viewer): download the backpack as a standalone HTML file`

---

### Task 4: Choose the capture library

**Files:**
- Create (scratchpad only, not committed): a comparison harness
- Modify: `package.json`, `yarn.lock`, the spec ("Left to the builder")

- [ ] **Step 1: Capture one stage-drawn part** (about 2000×8000 of the V17 test build, images already data URLs) with `modern-screenshot` `domToBlob`, `@zumer/snapdom`, and `html-to-image` `toBlob`. Read each library's current README for its options first.
- [ ] **Step 2: Compare** in Chromium: fonts, iconify icons, gradients, CSS background images, `<img>` images, private row styles, and seconds per part.
- [ ] **Step 3: Ask the user to run the same harness in Firefox and Safari** and report what looks wrong. If no library is acceptable, stop and return to the spec's approaches.
- [ ] **Step 4: Add only the chosen library and `fflate`** (`yarn add`), and record the choice and measured time per part in the spec.
- [ ] **Step 5: Commit** `chore: add backpack capture and zip libraries`

---

### Task 5: Image export in parts

**Files:**
- Create: `app/composables/viewer/useBackpackImageExport.ts`, `app/composables/viewer/backpackParts.ts` (DOM measuring, cloning, inlining)
- Modify: `app/composables/viewer/useBackpackRender.ts`, `app/components/viewer/modal/BackpackModal.vue`, `app/lib/viewer/render.ts`, `docs/feature-parity.md:80-81`
- Delete: `.yarn/patches/dom-to-svg-npm-0.12.2-dfe442df49.patch`, `dom-to-svg` and `canvas-size` (+ `@types/canvas-size`) from `package.json`; `app/lib/viewer/render.ts` if only `copyStyles` remains, move it next to the stage

**Interfaces:**
- Consumes: Tasks 1–4.
- Produces:
  - `measureBlocks(root: HTMLElement): Block[]` — marks each measured element `data-export-item="<n>"`
  - `buildPart(root: HTMLElement, items: number[]): HTMLElement` — a clone holding only those items (and all `<style>` elements); a `.pack-row` with none is removed
  - `inlineImages(part: HTMLElement, styles: HTMLStyleElement[], signal: AbortSignal): Promise<{ failed: Set<string>; restore(): void }>`
  - `useBackpackImageExport()` returns `{ exportToImage(), cancel(), progress: Ref<{ part: number; total: number } | null>, failedImages: Ref<number>, error: Ref<string | null> }`

- [ ] **Step 1: Measure.** Blocks in document order: title with scores; per pack row its image and header as one block with `keepWithNext: true`; its cards (`.project-row > .row > *`) through `groupLines`; the notes container as one block.
- [ ] **Step 2: Capture each part** of `planParts(blocks, 8000)`: append `buildPart(...)` to the stage at 2000px, `inlineImages`, capture at `partScale(width, height)`, then remove the clone and `restore()`. Keep only the PNG blobs.
  - `inlineImages` fetches each `img` source and each non-font `url(...)` in the stage's styles (via `rewriteCssUrls`); a failure becomes a grey SVG placeholder data URL and its URL goes into `failed`. Cache nothing across parts except failures.
- [ ] **Step 3: Download.** One part (or an empty plan, captured as the whole root) → `.png`. More → `fflate` `zipSync` with `level: 0` → `.zip`. `signal` is checked between parts and images; the stage is disposed in `finally`.
- [ ] **Step 4: UI in `BackpackModal`.** Button text "Download Image"; while running it is disabled, as is "Download HTML", and the text "Rendering part N of M" and a "Cancel" button show. Closing the modal cancels. Afterwards: "N images could not be read and were replaced by a placeholder" when N > 0 (distinct URLs); on error, "The export failed: <message>".
- [ ] **Step 5: Remove the old code and dependencies** listed above, then `yarn install`. Run `grep -rn "dom-to-svg\|canvas-size\|export.html" app public package.json` — expected: no output.
- [ ] **Step 6: Verify in the browser.**
  - V17 test build (1500 choices): a zip; parts are 2000px wide and at most 8000px tall; every choice appears once and whole; no header at the bottom of a part.
  - Empty backpack and a three-choice build: a single `.png`.
  - Cancel mid-way, then export again: completes; no leftover iframe in the DOM.
  - A choice image set to a host without CORS: placeholder and the message.
  - 300 build notes: the notes part is complete, though scaled.
  - Phone-width window: parts are still 2000px wide with the desktop layout.
- [ ] **Step 7: Run** `yarn build` and `yarn preview`, repeat the V17 export once (production CSS is a linked stylesheet).
- [ ] **Step 8: Commit** `feat(viewer): export the backpack image in parts`
