# Viewer search normalization

## Why

A Discord bug report: titles containing `’` (U+2019) cannot be found with any
apostrophe. The query has `’` remapped to `'`, but titles and text do not, so
the two never match.

## Goals

- The query and the searched strings go through the same cleanup: quotes,
  apostrophes, dashes, whitespace, case and diacritics.
- HTML tags and line breaks in titles and text do not get in the way.
- Closing the search window resets the total result count.

## Non-goals

- Ignoring apostrophes: `knights` does not find `Knight's`.
- Decoding HTML entities (the Worm V17 project has none).
- Any change to the search syntax.

## Approaches

- **Clean once when the worker loads the project.** Fast searches, but holds a
  second copy of all titles and text in memory.
- **Clean during each search (chosen).** No extra memory held. Some users are on
  weak mobile devices, where a crashed tab is worse than a slower search, and
  the search already runs in a background worker. On Worm V17, cleaning takes
  about 230 ms per search in Node, against 60 ms today.
- **Save cleaned text in IndexedDB.** Rejected: saved copies would need
  rebuilding whenever the rules change.

## Design

`app/lib/viewer/search/norm.ts` gets one cleanup for plain strings, used on the
query, and one for project strings, which strips HTML first and then applies the
same cleanup. `worker.ts` uses the second wherever it matches a project string:
titles, texts, IDs, parent and row titles, and required choice names.

The cleanup:

- Quotes and apostrophes: the existing mapping, plus `ʼ` (U+02BC).
- Dashes: the existing mapping, plus em dash, horizontal bar and minus sign
  (U+2014, U+2015, U+2212), all to `-`.
- Runs of whitespace, including line breaks and non-breaking spaces, become one
  space.
- Lowercase, then strip diacritics (as today).

HTML stripping:

- `<br>` and block tags (`p`, `div`, `li`, `ul`, `ol`, headings, table rows and
  cells) become a space, so neighbouring words stay apart.
- Other tags are removed outright, so `Fire<b>ball</b>` matches `fireball`.
- Only `<` followed by a letter, `/` or `!` starts a tag, so `a < b` survives.
- A missing title or text counts as empty.

`SearchModal.vue` sets `searchResultCount` to 0 where it already clears the
query and results on close.

## Testing

Unit tests in `norm.test.ts` for each rule, including the report's case
(`Knight’s` found by both apostrophes). Then a manual check in the viewer with a
real project, including the count after closing and reopening search.
