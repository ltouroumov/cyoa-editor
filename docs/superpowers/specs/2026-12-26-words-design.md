# Viewer words: design

## Intent

Authors define tokens ("words") that stand for a phrase in their text, and
choices can change the phrase (names, pronouns, deity titles). The viewer
ignores this today, so players see raw tokens. Scope is viewer only, as a
supported feature rather than a 1:1 copy of the legacy viewer.

## Data (V1)

- `words[]`: `{ id, replaceText }` at project level. `id` is any string.
- Choice: `textfieldIsOn`, `idOfTheTextfieldWord`, `wordChangeSelect`,
  `wordChangeDeselect`.

Players cannot type words; the legacy image viewer has no input for it.

## Behaviour

A word's phrase is worked out from the current selection, never remembered:

1. If `id` is a point type id: that point type's current total.
2. Otherwise, the `wordChangeSelect` of the most recently selected choice that
   has `textfieldIsOn` and targets the word. Multi-select choices count while
   their count is above zero.
3. Otherwise, `replaceText`.

`wordChangeDeselect` is not used.

Replacement:

- Tokens are plain text, not regular expressions.
- Where tokens overlap, the longest one wins.
- A phrase may contain other tokens; they are expanded too. A token already
  being expanded is left as written, so self-references cannot loop.
- Words with an empty `id` are ignored. A change that targets an unknown word
  does nothing.

## Where it applies

Everywhere the viewer shows a project title or body text: rows, choices,
addons, backpack, details popup, parents view, requirement messages, notes
headings, search results, and text and image exports.

## Approaches considered

1. **Remembered phrases, as the legacy viewer does.** Each select or deselect
   overwrites the phrase. Matches what authors tested, but a reloaded build can
   read differently from the screen it was saved from.
2. **Worked out from the selection (chosen).** Screen and reloaded build always
   agree. Cost: the "on deselect" phrase is ignored.

Survey of 502 indexed projects: 60 use words, 31 have choices that change one.
In 8 of those, some on-deselect phrase differs from the default. In all but one
the difference is blank against blank, or one where the default reads better
than what the legacy viewer shows. The one real loss is a project with a custom
message that appears only after deselecting.

## Other decisions

- Search matches the text as written by the author; results display phrases.
- A saved build stores choice titles with the phrases in effect when saved.
- Choice and addon titles always render as HTML, with or without words, as row
  titles already do. (Requested by the user; a long-wanted change.)

## Shape

Resolution is plain logic in `app/lib/viewer/words.ts`, with tests; a
composable feeds it the loaded project, selection and point totals. Components
and exports call it where they show text. Parity doc updated.
