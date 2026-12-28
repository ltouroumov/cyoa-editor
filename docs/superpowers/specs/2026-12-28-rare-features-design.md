# Result rows, point-type counters, object buttons, project download

Viewer only. Approved in conversation on 2026-12-28.

## Intent

Close the last wanted viewer parity gaps, so that players of other people's
projects get the behaviour those projects were written for.

## Result rows (`isResultRow`)

- The row draws the player's selected choices instead of its own `objects`, in
  project order (main rows only, never backpack rows).
- With a `resultGroupId`, only choices that carry that id in `groups`, or whose
  own row has that `resultGroupId`, are listed.
- Cards follow the result row: width, `choicesShareTemplate`, `textIsRemoved`.
  `resultShowRowTitle` puts each pick's source row title above its card.
- Cards behave like the originals: clicking removes the pick; multiple choices
  keep their - / + controls. No "Add picture" button.

## Point-type counters

A multiple choice with `isMultipleUseVariable` off and a `multipleScoreId`
naming a point type counts in that point type, unless the choice also has a
score on it. (Added after review: real projects leave ordinary choices in this
mode, naming the currency they cost.)

- The point type's total includes the sum of the pick counts of every choice
  that counts in it (plus its usual scores).
- A pick can be added while that total is below the choice's maximum, and
  removed while it is above the minimum. Choices sharing a point type share it.
- Random buttons and picture upload obey the same limit. Build codes and saved
  builds restore without checking it, like other limits on import.
- The picks are ordinary selections (highlighted, in the backpack and codes).
- The total is derived from the counts, so build codes need no new key.
- Any other multiple choice keeps counting on its own.
- A missing or unreadable bound means no upper limit and a lower limit of zero
  (legacy refuses to add without a maximum). A saved count that is not a number
  is restored as one pick.

## Object buttons (`isButtonObject`)

The choice cannot be clicked, like `isNotSelectable`. That is all the legacy
viewer does with the flag.

## Project download

A "Download project (.json)" button in the menu drawer's **Save / Load** tab
(name unchanged). It saves the loaded project data, without picks or uploaded
pictures.

## Approaches

- Counters: **derive the total from the pick counts** (chosen), or store a
  counter per point type as legacy mutates `startingSum`. Stored counters would
  need saving, exporting and repairing when choices are pruned.
- Download: **serialise the parsed project** (chosen), or keep the original
  file text in memory, doubling the footprint of large projects.

## Non-goals

- Legacy's omission of point-counter picks from the backpack and codes.
- Negative pick counts.
- Pruning incompatible choices when only a pick count changes (the viewer does
  not do this for scores today).
- Project stats, whole-page image export, a separate ID/name list.
