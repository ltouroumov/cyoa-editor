# Button rows and variables (viewer)

## Intent

People using this viewer load projects that rely on button rows, and today the
buttons do not appear. Of 502 indexed projects, 41 have button rows (394 rows).
Variables are part of the same work: a button is the only thing that changes one.

| Kind | Rows found | Projects |
|---|---|---|
| Random roll, uniform | 197 | 30 |
| Random roll, weighted | 96 | 4 |
| Variable toggle | 101 | 12 |
| One-time variable button | 0 | 0 |
| Add to a point type | 0 | 0 |

## Goals

- Button rows show their button and it works.
- Random rolls, uniform and weighted.
- Variable toggles, readable by every requirement in the project.
- Toggle states survive saved builds and build codes.

## Non-goals

- The "add to a point type" button and its min/max range (`btnPointAddon`,
  `pointTypeRandom`, `randomMin`, `randomMax`, `buttonTypeRadio: sumaddon`). The
  legacy image viewer never reads them. Mark N/A in `docs/feature-parity.md`.
- `variables[].isTrue`: dead in legacy.
- Matching legacy roll odds or its accidental deselects.
- Editor support.
- Buttons on backpack rows (2 rows found). *Builder's call if it comes free.*

## Approaches

1. **Toggles as separate state, joined with the selection only where
   requirements are evaluated.** (Chosen.) Selection, backpack, row limits and
   scores keep dealing only with real choices.
2. Put variable ids into the selection map, as legacy does. Less wiring, but
   every place that looks up a selected id as a choice would have to skip them.

For rolls: **clean rules** (chosen) or a copy of legacy behaviour.

## Data

Optional fields in `lib/types/v1` and `lib/import/schema/v1-format.ts`
(`variables` and `Variable` exist there as required today):

- Project: `variables?: { id, isTrue? }[]`
- Styling: `rowButtonXPadding`, `rowButtonYPadding`
- Row: `buttonText`, `buttonId`, `buttonType`, `buttonRandom`,
  `buttonRandomNumber` (number or string), `isWeightedRandom`,
  `onlyUnselectedChoices`, `onlyIfNoChoices`
- Choice: `randomWeight` (number or string)

## Buttons

On a row with `isButtonRow`, the button takes the place of the row image (the
image is not shown, as in legacy), following the row's layout template. It is
labelled `buttonText`, with words and HTML applied as for titles. It takes that
place even when the row has no image, and the "hide row images" setting does not
hide it. Padding is `rowButtonXPadding` (top and bottom) and
`rowButtonYPadding` (sides) in px, from the row's styling when it has private
styling and the project's otherwise; 0 or missing keeps the default look.
The row's choices stay clickable as usual.

With `onlyIfNoChoices`, any button (roll or variable) is disabled while the row
has a selection.

`buttonRandom` decides the kind: true is a roll, otherwise a variable button.

## Rolls

One press makes `buttonRandomNumber` draws (missing or unreadable: 1; zero or less: none), one after
another. Each draw picks from the row's choices that could be selected at that
moment:

- selectable (not `isNotSelectable`, not an info row),
- not already selected, and not already drawn during this press,
- requirements met,
- selecting it would not push a protected point type below zero.

The picked choice is selected exactly as if clicked, so row limits, activations,
deactivations and resets all apply. On a pick-one row, rolling again swaps the
choice. A multi-select choice is selected once.

Because selected choices are never drawn, `onlyUnselectedChoices` has no
effect. It does not need to be read.

With `isWeightedRandom`, each candidate's chance is proportional to
`randomWeight` (missing, blank or unreadable: 100; zero or less: never drawn).
Otherwise all candidates are equally likely.

A roll button is disabled when there is nothing to draw.

## Variables

A variable button flips `buttonId` on or off (`buttonType` true) or turns it on
once and then disables itself (`buttonType` false or missing). A button with no `buttonId`
does nothing and is disabled. The button shows whether its variable is on
*(my call: legacy gives no indication)*.

A variable is any id declared in `variables` or named by a variable button's
`buttonId`. The set of active variables is separate state. Every requirement check (rows,
choices, addons, scores, shown requirements, point types' `activatedId`, row
auto-deselect) treats an active variable id like a selected choice id.

- Changing a variable re-runs the same pruning as a selection change: choices
  whose requirements no longer hold are deselected. Row limits then need no
  change, and the below-zero guard does not block a toggle (nor does legacy).
- A choice with `cleanACtivatedOnSelect` also turns every variable off, as in
  legacy, before pruning (also when rolled). A click blocked by the below-zero
  guard leaves them on.
- Loading or unloading a project turns every variable off.

### Showing a requirement on a variable

A variable has no title. Where a requirement would name one, use the label of the
first button that toggles it; if there is none, leave the id out, and hide the
whole line when nothing is left. *(My call.)* The parents view lists choices
only.

## Saved builds and codes

- "Clear Choices" turns variables off too, and toggling one marks the build
  modified. Everywhere that asks "is there anything here?" (import clear and
  overwrite confirmation, build card confirmations, updating a build) counts
  active variables as well as choices.
- Saved builds gain an optional list of active variables. Loading a build
  replaces the current variables with it (none, for older builds).
- Both export code formats list active variable ids alongside choice ids, as
  codes do. Import recognises variable ids, so codes made by the legacy viewer
  restore toggles.
- Text and Markdown exports have no list of variables. Requirement lines in the
  Markdown export name them the same way as on screen.

## Testing

Unit tests in `lib` for the draw (with an injected random source), for pruning
after a toggle, and for code export and import. A sample project in
`docs/samples/` covering both roll kinds and a toggle, and a browser check.

Update `docs/feature-parity.md`.

## Left to the builder

File layout within the CLAUDE.md rules, and the button's exact look.
