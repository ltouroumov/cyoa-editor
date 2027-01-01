# Viewer Search Normalization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Viewer search matches titles and text regardless of quote, apostrophe, dash, whitespace or HTML differences, and resets its result count on close.

**Architecture:** Two pure functions in `norm.ts`, one for the query and one for project strings. The search worker calls them at comparison time and caches nothing.

**Tech Stack:** TypeScript, Vue 3, Web Worker, Vitest (node environment).

**Spec:** `docs/superpowers/specs/2027-01-01-search-normalization-design.md`

## Global Constraints

- Clean during each search: no cached or stored copy of cleaned text.
- Apostrophes are remapped, never ignored: `knights` does not find `Knight's`.
- No HTML entity decoding, no search syntax changes.
- Only V1 viewer code changes; logic stays in `app/lib`.

## Review Focus

- A title or text that is missing, `null` or a number (real V1 files are messy): search still runs. Task 1.
- A query such as `cost:<10`: the `<` survives, because queries are never HTML-stripped. Task 1.
- Prose such as `a < b and c > d`: nothing is removed. Task 1.
- A tag whose attribute contains `>`: no attribute leftovers become searchable. Task 1.
- HTML comments: their content is not searchable. Task 1.

---

### Task 1: Normalize both sides of the search

**Files:**
- Modify: `app/lib/viewer/search/norm.ts`
- Modify: `app/lib/viewer/search/worker.ts` (`normalizeSearchQuery`, `matchesOne`, `matchesAll`)
- Test: `app/lib/viewer/search/norm.test.ts`

**Interfaces:**
- Consumes: existing `sanitizeString(s: string): string` and `foldDiacritics(s: string): string`.
- Produces:
  - `normalizeSearchText(value: string): string`, for the query.
  - `normalizeProjectText(value: unknown): string`, for project strings.

- [ ] **Step 1: Write the failing tests** (append to `norm.test.ts`, extending the import)

```ts
describe('normalizeSearchText', () => {
  it.each(['Knight’s', "Knight's", 'Knightʼs'])('maps %s to one form', (s) => {
    expect(normalizeSearchText(s)).toBe("knight's");
  });

  it('keeps apostrophes', () => {
    expect(normalizeSearchText('Knight’s')).not.toBe('knights');
  });

  it.each(['\u2013', '\u2014', '\u2015', '\u2212'])('maps dash %s', (dash) => {
    expect(normalizeSearchText(`a${dash}b`)).toBe('a-b');
  });

  it('collapses whitespace, line breaks and non-breaking spaces', () => {
    expect(normalizeSearchText(' Fire \n\r\n\u00A0 Magic ')).toBe('fire magic');
  });

  it('folds case and diacritics', () => {
    expect(normalizeSearchText('Mangekyō')).toBe('mangekyo');
  });

  it('does not strip HTML from a query', () => {
    expect(normalizeSearchText('cost:<b>')).toBe('cost:<b>');
    expect(normalizeSearchText('cost:<10')).toBe('cost:<10');
  });
});

describe('normalizeProjectText', () => {
  it('matches the reported title with either apostrophe', () => {
    expect(normalizeProjectText('Knight’s Valor')).toContain(
      normalizeSearchText("knight's valor"),
    );
  });

  it('removes inline tags without splitting words', () => {
    expect(normalizeProjectText('Fire<b>ball</b>')).toBe('fireball');
  });

  it.each(['<br>', '<br />', '</p><p>', '</li><li>', '</h2>', '</td><td>'])(
    'keeps words apart across %s',
    (tags) => {
      expect(normalizeProjectText(`fire${tags}magic`)).toBe('fire magic');
    },
  );

  it('drops attributes, including ones containing >', () => {
    expect(
      normalizeProjectText('<span title="a>b" style=\'x\'>magic</span>'),
    ).toBe('magic');
  });

  it('drops comments', () => {
    expect(normalizeProjectText('a<!-- <b>hidden</b> -->b')).toBe('ab');
  });

  it('keeps a lone less-than', () => {
    expect(normalizeProjectText('a < b and c > d')).toBe('a < b and c > d');
  });

  it.each([undefined, null])('treats %s as empty', (value) => {
    expect(normalizeProjectText(value)).toBe('');
  });

  it('accepts a number', () => {
    expect(normalizeProjectText(42)).toBe('42');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `yarn test app/lib/viewer/search`
Expected: FAIL, `normalizeSearchText is not a function`

- [ ] **Step 3: Implement in `norm.ts`**

- Add to `sanitizeChars`: `\u02BC` → `'`; `\u2014`, `\u2015`, `\u2212` → `-`.
- `normalizeSearchText`: `sanitizeString`, collapse `\s+` to one space, trim, lowercase, `foldDiacritics`.
- `normalizeProjectText`: `String(value ?? '')`, strip HTML, then `normalizeSearchText`. Strip with one replace, so tags inside comments go with the comment:

```ts
const HTML_TAG =
  /<!--[\s\S]*?-->|<![^>]*>|<\/?([a-zA-Z][^\s/>]*)(?:"[^"]*"|'[^']*'|[^'">])*>/g;
const BLOCK_TAG = /^(br|p|div|li|ul|ol|h[1-6]|table|tr|td|th)$/i;
// replacement: BLOCK_TAG.test(tagName ?? '') ? ' ' : ''
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `yarn test app/lib/viewer/search`
Expected: PASS

- [ ] **Step 5: Wire up `worker.ts`**

- `normalizeSearchQuery(query)` returns `normalizeSearchText(query)`; drop the function and call it directly if nothing else remains.
- `matchesOne` and `matchesAll` compare against `normalizeProjectText(text)`. Every project string (titles, texts, IDs, parent, row, required names and IDs) already goes through these two.
- Remove the unused `foldDiacritics` / `sanitizeString` imports.

- [ ] **Step 6: Check types, lint and all tests**

Run: `yarn check && yarn lint && yarn test`
Expected: no errors, all tests pass

- [ ] **Step 7: Commit**

```bash
git add app/lib/viewer/search
git commit -m "fix(viewer): normalize titles and text in search like the query"
```

### Task 2: Reset the result count on close

**Files:**
- Modify: `app/components/viewer/modal/SearchModal.vue` (the `watch(isSearchVisible, ...)` block)

No automated test: the project has no component test setup (Vitest runs in node).

- [ ] **Step 1: Set `searchResultCount.value = 0` alongside the other resets**

- [ ] **Step 2: Verify in the viewer**

Run `yarn dev`, load `docs/tmp/project-v17.json` (or any project with over 500 matches for some word).

- Search a common word: "N total results" appears. Close search and reopen: the line is gone.
- Search `knight’s valor` and `knight's valor`: both find Knight’s Valor.
- Search `cost:<10`: results still appear.

- [ ] **Step 3: Lint and commit**

Run: `yarn lint`

```bash
git add app/components/viewer/modal/SearchModal.vue
git commit -m "fix(viewer): reset the search result count on close"
```
