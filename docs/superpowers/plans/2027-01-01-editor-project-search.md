# Editor Project Search Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ctrl+K finds every kind of thing in a V2 project, by name, ID or text.

**Architecture:** Plain functions in `lib/editor/projectSearch` turn the project into flat entries and match a query against them. A worker wraps them. A composable sends the worker fresh entries when search is open and the project has changed since the last send. `OmniBar.vue` only shows and opens results.

**Tech Stack:** Nuxt 4, Vue 3, Pinia, PrimeVue, Vite `?worker`, Vitest (node environment).

**Spec:** `docs/superpowers/specs/2027-01-01-editor-project-search-design.md`

## Global Constraints

- Work on branch `feat/project-search`.
- Logic goes in `app/lib`; editor code never imports viewer code, and `lib/shared` imports from neither side.
- No change to the V2 format or to the viewer's search behaviour. No query syntax.
- Not searched: requirement captions, choices' score line captions, clipboard, navigation and backpack tab labels.
- Image data is never sent to the worker; only the URL of a remote image.
- Each result list shows at most 50 and counts the rest.
- Baseline: 848 tests pass, `yarn check` exits 0, `yarn lint` has 0 errors. Keep it so.

## Review Focus

1. Ctrl+K pressed right after typing in a form, before the draft is saved (300 ms): the new text is found. (Task 5)
2. An imported file with a missing `header`, `metadata` or `name`, or a child cycle: search still works. (Task 2)
3. A query of only spaces, or of characters like `(`, `*`, `[`: nothing breaks, and they match literally. (Task 3)
4. A read-only tab reloads the project while search is open: old results go, new ones come. (Task 5)
5. A reply for an earlier query arrives after a newer one was sent: it is ignored. (Task 5)

---

### Task 1: Share the string cleanup

**Files:**
- Move: `app/lib/viewer/search/norm.ts` → `app/lib/shared/searchText.ts`
- Move: `app/lib/viewer/search/norm.test.ts` → `app/lib/shared/searchText.test.ts`
- Modify: `app/lib/viewer/search/worker.ts` (import path)

**Interfaces:**
- Produces: `normalizeSearchText(value: string): string`, `normalizeProjectText(value: unknown): string` (unchanged), and new `visibleText(value: unknown): string`: the string with HTML stripped, case and accents kept.

- [ ] **Step 1:** `git mv` both files and point the test's import at `./searchText`. Add:

```ts
describe('visibleText', () => {
  it('strips tags and keeps case and accents', () => {
    expect(visibleText('<p>Mangekyō</p><p>Eye</p>').trim().split(/\s+/)).toEqual([
      'Mangekyō',
      'Eye',
    ]);
    expect(visibleText(undefined)).toBe('');
  });
});
```

- [ ] **Step 2:** Run `yarn test app/lib/shared/searchText.test.ts`. Expected: FAIL, `visibleText` is not a function.
- [ ] **Step 3:** Add `visibleText` (`stripTags(String(value ?? ''))`), make `normalizeProjectText` use it, and update the import in `worker.ts`.
- [ ] **Step 4:** Run `yarn test`. Expected: all pass.
- [ ] **Step 5:** Commit: `refactor: share the search text cleanup`

---

### Task 2: Collect the searchable entries

**Files:**
- Create: `app/lib/editor/projectSearch/entries.ts`
- Test: `app/lib/editor/projectSearch/entries.test.ts`

**Interfaces:**
- Produces:

```ts
export type SearchKind =
  | 'page' | 'row' | 'choice' | 'addon' | 'button'
  | 'score' | 'style' | 'image' | 'variable' | 'group' | 'word';

export type SearchEntry = {
  id: string;
  kind: SearchKind;
  label: string;    // what the result shows
  names: string[];  // name fields, without the id
  text: string[];   // text fields
};

export type SearchSource = {
  objects: Map<string, AnyObject>;
  children: Map<string, ChildObject[]>;
  scores: Map<string, ProjectScore>;
  groups: Map<string, ProjectGroup>;
  variables: Map<string, ProjectVariable>;
  words: Map<string, ProjectWord>;
  styles: ProjectStyles;
  media: ProjectMedia;
};

export function collectSearchEntries(source: SearchSource): SearchEntry[];
```

Rules:

| Kind | `names` | `text` | `label` (first non-empty) |
|---|---|---|---|
| objects | `name`, `header.title` | `header.text` | name, header title, (addon: parent's label), id |
| score | `title` | `unit`, `beforeText` | title, id |
| style | `name` | `comment` | name, id |
| image | `metadata.title` | `metadata.author`, `metadata.source`, `data` if `isRemote` | title, id |
| variable, group | `name` | none | name, id |
| word | `name` | `value`, or for a switch its default and every case value | name, id |

- Only strings and numbers are kept, as strings; empty ones are dropped. This keeps entries cloneable whatever the file holds.
- Objects are those reachable from `children.get('@root')` through objects that exist, depth first in child order, each once. Then scores, styles, images, variables, groups, words.

- [ ] **Step 1: Write the failing tests.** Build a `source` with: page `p` → row `r` → choice `c` (`name: 'Sword'`, `header: { title: 'Blade', text: '<p>Sharp</p>' }`, a `price` component whose line has `beforeText: 'Costs'`) → addon `a` (`name: ''`, `header: { title: '' }`); an object `lost` with no parent; one score, style, word (switch value), variable, group; an embedded image `m1` (`data: 'data:image/png;base64,AAAA'`) and a remote one `m2` (`data: 'https://example.com/dragon.png'`). Assert:

```ts
const entries = collectSearchEntries(source);
const byId = (id: string) => entries.find((e) => e.id === id);

expect(entries.map((e) => e.id).slice(0, 4)).toEqual(['p', 'r', 'c', 'a']);
expect(byId('c')).toEqual({
  id: 'c', kind: 'choice', label: 'Sword',
  names: ['Sword', 'Blade'], text: ['<p>Sharp</p>'],
});
expect(byId('a')!.label).toBe('Sword');
expect(byId('lost')).toBeUndefined();
expect(byId('w')!.text).toEqual(['default value', 'case value']);
expect(byId('m2')!.text).toContain('https://example.com/dragon.png');
expect(JSON.stringify(entries)).not.toContain('base64');
expect(JSON.stringify(entries)).not.toContain('Costs');
```

Add `it('survives missing fields and child cycles')`: a choice with no `header` and no `name`, an image with no `metadata`, and `children` where `r` lists `p` again. Assert it returns, `p` appears once, and the nameless choice's `label` is its id.

- [ ] **Step 2:** Run `yarn test app/lib/editor/projectSearch`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `collectSearchEntries`.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(editor): collect the searchable text of a project`

---

### Task 3: Match a query

**Files:**
- Create: `app/lib/editor/projectSearch/match.ts`
- Test: `app/lib/editor/projectSearch/match.test.ts`

**Interfaces:**
- Consumes: `SearchEntry` (Task 2); `normalizeSearchText`, `normalizeProjectText`, `visibleText` (Task 1).
- Produces:

```ts
export type SearchHit = { id: string; kind: SearchKind; label: string; snippet?: string };
export type ProjectSearchResults = {
  names: SearchHit[]; nameCount: number;
  text: SearchHit[]; textCount: number;
};
export type IndexedEntry = { entry: SearchEntry; names: string[]; allNames: string; allText: string };

export function indexEntries(entries: SearchEntry[]): IndexedEntry[];
export function searchEntries(index: IndexedEntry[], query: string, limit = 50): ProjectSearchResults;
```

Rules:

- Terms are the cleaned query split on spaces. No terms: empty results.
- `names` holds the cleaned names and the cleaned id; `allNames` is them joined by a space; `allText` is the cleaned text fields joined by a space.
- Name match: every term is in `allNames`. Text match: otherwise, every term is in `allNames` or `allText`.
- Name rank: 0 if a name equals the whole cleaned query, 1 if one starts with it, 2 otherwise. Stable within a rank; text matches keep entry order.
- A hit's `label` is `visibleText(label)` trimmed, or the id.
- `snippet` is for text matches only. Take the first term (query order) found in a text field. Split that field's `visibleText` on whitespace, find the first word whose cleaned form contains the term, and keep 4 words before it and 10 after, with `…` on each cut side. Then cap at 120 characters, ending with `…`. Build snippets only for the hits returned.

- [ ] **Step 1: Write the failing tests.** Entries, in this order: `c1` "Dragon Blood" with text `<p>You can breathe <b>dragon</b> fire once a day</p>`; `c2` "Old Dragon Fire"; `c3` "Dragon Fire Breath"; `c4` "Dragon Fire"; `c5` "Knight’s Valor".

```ts
const search = (q: string, limit?: number) =>
  searchEntries(indexEntries(entries), q, limit);

expect(search('dragon fire').names.map((h) => h.id)).toEqual(['c4', 'c3', 'c2']);
expect(search('fire dragon').nameCount).toBe(3);
expect(search('dragon fire').text).toEqual([
  { id: 'c1', kind: 'choice', label: 'Dragon Blood',
    snippet: 'You can breathe dragon fire once a day' },
]);
expect(search("knight's").names[0]!.id).toBe('c5');
expect(search('c4').names.map((h) => h.id)).toEqual(['c4']);
const limited = search('dragon', 1);
expect([limited.names.length, limited.nameCount, limited.textCount]).toEqual([1, 4, 0]);
for (const q of ['', '   ']) expect(search(q).nameCount + search(q).textCount).toBe(0);
for (const q of ['(', '*', '[a-']) expect(search(q).nameCount).toBe(0);
```

Add: an entry with 40 words of text `w0 … w39`, query `w20`, snippet equals `'…w16 w17 w18 w19 w20 w21 w22 w23 w24 w25 w26 w27 w28 w29 w30…'`; and one whose text is `'(x) ' + 'y'.repeat(300)`, query `(x)`, snippet length 121 ending in `…`.

- [ ] **Step 2:** Run `yarn test app/lib/editor/projectSearch/match.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement both functions, using `includes`, never a regular expression built from the query.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(editor): match and rank project search results`

---

### Task 4: The worker

**Files:**
- Create: `app/lib/editor/projectSearch/handler.ts`, `app/lib/editor/projectSearch/worker.ts`
- Test: `app/lib/editor/projectSearch/handler.test.ts`

**Interfaces:**
- Consumes: `indexEntries`, `searchEntries` (Task 3).
- Produces:

```ts
export type SearchRequest =
  | { type: 'load'; loadId: number; entries: SearchEntry[] }
  | { type: 'search'; requestId: number; query: string };
export type SearchResponse =
  | { type: 'ready'; loadId: number }
  | { type: 'results'; requestId: number; results: ProjectSearchResults }
  | { type: 'error'; message: string };

export function createSearchHandler(): (request: SearchRequest) => SearchResponse;
```

- [ ] **Step 1: Write the failing tests:** `load` with one entry named "Sword" and `loadId: 1` returns `{ type: 'ready', loadId: 1 }`; `search` `sword` with `requestId: 7` then returns `requestId: 7` and `results.nameCount` 1; a second `load` with no entries makes the same search count 0; `load` with `entries: null as any` returns `type: 'error'`.
- [ ] **Step 2:** Run `yarn test app/lib/editor/projectSearch/handler.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement the handler, catching every error into an `error` response. `worker.ts` only creates one handler and posts its answer to each message. Requests and responses are posted as objects, not JSON strings.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(editor): run project search in a worker`

---

### Task 5: Keep the worker fresh

**Files:**
- Create: `app/composables/editor/useProjectSearch.ts`
- Test: `app/composables/editor/useProjectSearch.test.ts`

**Interfaces:**
- Consumes: `collectSearchEntries` (Task 2), `SearchRequest`, `SearchResponse` (Task 4), `useProjectStore`, `pendingEdits` from `~/composables/editor/draft/useDraft`.
- Produces:

```ts
export type SearchPort = Pick<Worker, 'postMessage' | 'terminate' | 'addEventListener'>;

export function useProjectSearch(
  open: Ref<boolean>,
  query: Ref<string>,
  createWorker: () => SearchPort,
): {
  results: Ref<ProjectSearchResults | null>;
  preparing: Ref<boolean>;
  error: Ref<string | null>;
};
```

Behaviour:

- Nothing is created or sent until `open` is true.
- On opening: clear `error`, call `pendingEdits.flush()`, then send `load` if stale. Stale means `toRaw(store.objects)` or `store.changeVersion` differs from the last send (an import or reload replaces the map; an edit bumps the version).
- The same check runs when either changes while open. Sending `load` clears `results`.
- Pass raw store values to `collectSearchEntries` (`toRaw` on each map, `styles` and `media`).
- A non-blank query sends `search` after any `load`, with a new `requestId`; only the reply with the latest id is shown. A blank query or closing sets `results` to `null` and drops replies in flight.
- `preparing` is true from a `load` until the `ready` with its `loadId`.
- On an `error` response, a worker `error` event, or a throw while collecting: `error` becomes `'Search failed. Close and reopen to try again.'`, the worker is terminated and forgotten, and nothing more is sent until `open` turns true again.
- `onScopeDispose` terminates the worker.

- [ ] **Step 1: Write the failing tests.** Follow `useProjectStore.test.ts` for the Pinia setup; stub the globals `ref`, `computed`, `watch`, `toRaw`, `onScopeDispose` (and `shallowRef` if used). A fake port records `sent`, `terminated`, and exposes `reply(data)`. Run each test inside an `effectScope()`, and `await nextTick()` after each change. Tests:
  - `'does nothing until opened'`: `sent` is empty.
  - `'loads once and reuses it'`: open, close, open again: one `load`. After `store.markDirty()` and reopening: two.
  - `'finds an edit that a form still holds'`: register a `pendingEdits` entry that sets a page named `Zebra` under `@root` and calls `markDirty()`; opening sends a `load` containing `Zebra`.
  - `'refreshes when the project is replaced while open'`: after results are shown, `store.importData(...)`: a new `load` and `search` are sent and `results` is `null`.
  - `'ignores a reply to an older query'`: query `a` then `ab`; replying with the first `requestId` leaves `results` `null`; the second fills it.
  - `'reports preparing until ready'`.
  - `'shows a failure and recovers on reopen'`: reply `error`: `error` is the message above and `terminated` is true; typing sends nothing; close and reopen creates a new worker and sends `load`.
- [ ] **Step 2:** Run `yarn test app/composables/editor/useProjectSearch.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement the composable.
- [ ] **Step 4:** Run the same command. Expected: PASS.
- [ ] **Step 5:** Commit: `feat(editor): keep the search worker up to date`

---

### Task 6: Show and open results

**Files:**
- Create: `app/lib/editor/projectSearch/location.ts`
- Test: `app/lib/editor/projectSearch/location.test.ts`
- Modify: `app/components/editor/OmniBar.vue`
- Modify: `docs/v2-features.md` (Search), `docs/architecture.md` (composables table)

**Interfaces:**
- Consumes: `useProjectSearch` (Task 5), `SearchHit` (Task 3), `buildStackFromObjectId` and `StackSource` from `~/lib/editor/screenStack`.
- Produces: `resultLocation(source: StackSource, hit: Pick<SearchHit, 'id' | 'kind'>): { root: EditorRoot; stack: any[] }`

| Kind | `root` | `stack` |
|---|---|---|
| page, row, choice, addon, button | `content` | `buildStackFromObjectId(source, id, 'object')` |
| score | `scores` | hint `'score'` |
| style | `styles` | hint `'style'` |
| image | `media` | hint `'image'` |
| variable, group, word | `variables`, `groups`, `words` | `[]` |

- [ ] **Step 1: Write the failing test:** one `it.each` over the table, using a `source` like the one in `screenStack.test.ts`. Include a score and an object sharing the id `x`, and assert that kind `score` opens `{ type: 'edit-score', scoreId: 'x' }`.
- [ ] **Step 2:** Run `yarn test app/lib/editor/projectSearch/location.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `resultLocation`. Run again. Expected: PASS.
- [ ] **Step 4:** Rewrite `OmniBar.vue` on `useProjectSearch`, keeping its dialog, focus handling and 200 ms debounce. `createWorker` is `() => new SearchWorker()` from `~/lib/editor/projectSearch/worker?worker`.
  - Body, first that applies: `error`; blank query, "Type to start searching ..."; `preparing` or `results` still `null`, "Preparing search…"; both counts 0, "No results"; the lists.
  - The name list, then an "in text" heading and the text list, each followed by `+ N more` when cut. Each row shows label, kind and id; a text match adds its snippet on a second, muted line. Rows are keyed by `kind:id`.
  - On the input: ↑/↓ move the selection over both lists, stopping at the ends, and keep it in view; Enter opens it, unless `event.isComposing`. The selection returns to the top when `results` changes. Hover and click still work.
  - Opening sets `editorStore.root` and `editorStore.stack` from `resultLocation(projectStore, hit)` and closes the box.
- [ ] **Step 5:** In `docs/v2-features.md`, set the project search row to `[Done]`: "Every kind of item, by name, ID or text; not requirement or score line captions". In `docs/architecture.md`, add `useProjectSearch` to the composables table.
- [ ] **Step 6:** Run `yarn test`, `yarn check`, `yarn lint`, `yarn build`. Expected: tests pass, check exits 0, no lint errors, build succeeds.
- [ ] **Step 7:** Check in a browser with `yarn dev` at `/editor`, on an import of `docs/samples/rare-features-test.json` and one of `docs/tmp/project-v17.json`:
  - Open one result of each kind the projects hold; each lands on the right screen.
  - Rename a choice and press Ctrl+K at once; the new name is found.
  - On the large project, note the time to first results after an edit, and that typing stays smooth.
  - Arrow keys, Enter, Escape.
  - No console errors (in particular no `DataCloneError`).
- [ ] **Step 8:** Commit: `feat(editor): search the whole project from Ctrl+K`
