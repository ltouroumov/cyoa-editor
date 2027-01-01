# Editor project search

## Why

Ctrl+K is the editor's quick way to jump to a thing. Today it matches only the
names and IDs of objects, on the main thread. It should find every kind of thing
in a project, including by a phrase remembered from its text, and stay smooth on
large projects.

## Non-goals

- A query language: no filters, `key:value` terms or `or`.
- "Show uses" (back-references). It belongs on each item's own screen, as a
  later feature.
- Searching requirement and score captions, the clipboard, or navigation and
  backpack tab labels.
- Changing the viewer's search or the V2 format.

## Approaches

| | Approach | Trade-off |
|---|---|---|
| **1 (chosen)** | A worker gets a fresh copy of the searchable text when search opens after a change | No change tracking, so results cannot drift; a short wait after an edit |
| 2 | Keep the worker's copy current, edit by edit | Always ready; every write path, including future ones, must report changes |
| 3 | No worker: search on the main thread in slices | No copy; the slicing is done by hand |

On the text of the Worm V17 sample (23,400 entries, 25 million characters), in
Node: collecting 4 ms, copying 28 ms, cleaning 226 ms, then 9 ms per search.
Moving to 2 later would not change what the author sees.

## What is searched

Every item is also found by its ID.

| Kind | Name | Text | Opening it |
|---|---|---|---|
| Pages, rows, choices, addons, buttons | name, header title | header text | its editor |
| Scores | title | unit, the score's own `beforeText` | Scores, with it selected |
| Styles | name | comment | the style |
| Images | title | author, source, URL of a remote image | the image |
| Variables, groups, words | name | every value of a word | its section (a stub today) |

- Image data is never sent to the worker. An embedded image has no URL to
  search.
- An object with no path to a page is left out. Deleting an object currently
  keeps its children in the file.

## Matching and results

- The query is split into words, and all must appear, in any order.
- Strings are cleaned as in the viewer: quotes, apostrophes, dashes,
  whitespace, case, diacritics, and HTML in project strings, whose entities are
  also decoded: the editor's rich-text field saves spaces and quotes as such.
- A **name match** has every word in the name fields or ID. A **text match** is
  any other item that has every word across its name and text. An item is
  listed once.
- Name matches come first: exact, then starting with the query, then the rest.
  Within a rank, and among text matches, order is stable.
- Each of the two lists shows at most 50 and counts the rest.
- A result shows its name and kind. A text match also shows a snippet around the
  first matching word.
- Arrow keys move the selection and Enter opens it. Clicking still works.

```
[ dragon fire                    ]
Dragon Fire                 choice
─ in text ────────────────────────
Dragon Blood                choice
  "…breathe dragon fire once a day…"
+ 212 more
```

## How it is built

- `lib/shared`: the string cleanup moves here from `lib/viewer/search/norm.ts`,
  so that both sides can use it.
- `lib/editor`: plain functions that turn a project into search entries and
  match a query against them. The worker is a thin wrapper around them.
- The worker cleans the entries once when it receives them and keeps them until
  it receives new ones or the project is closed.
- Opening search sends new entries if the project was edited or reloaded (import,
  takeover by another tab, another project) since the last send. A read-only tab
  whose project changes while search is open refreshes too.
- While the worker is preparing, the search box says so. A worker failure shows
  an error in the box, not an empty result.
- `OmniBar.vue` only shows results and opens them.

## Testing

- Unit tests for collecting entries (each kind, orphans left out, no image
  data) and matching (word order, cleanup, ranking, limits, snippets).
- The existing cleanup tests move with the code.
- Manual check with a large imported project: first search after an edit,
  typing, and opening one result of each kind.
- `docs/v2-features.md` (Search) matches the result.

## Decided by Claude, check these

- Score units and the score's own caption are still searched. "Captions" was
  taken to mean those on requirements and on choices' score lines.
- How name and text matches are told apart and ordered (above).
- An addon with no name or title is shown under its choice's name.
- The error message when the worker fails.

## Left to the builder

The message shapes between the page and the worker, and the snippet's length.
