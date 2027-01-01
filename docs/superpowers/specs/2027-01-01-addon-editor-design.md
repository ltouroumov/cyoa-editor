# Addon editor screen

## Intent

Opening an addon in the editor shows a placeholder. Replace it with an editing
screen.

In legacy iCYOA, an addon is hidden until its requirements are met and is then
selected automatically: seeing it and having it are one thing. NEO separates
them. An addon has a visibility condition, requirements to be active, and a
selection mode: automatic, or toggled by the player.

## Goals

- Edit an addon's name, header text, selection mode, visibility, requirements,
  scores and styles.
- Imported V1 addons behave as they did: automatic, with visibility and
  requirements both taken from the V1 requirements.

## Not included

- A way to add a component to an object. This will be designed separately.
- Picking or replacing images.
- Conditions that test whether an addon is active.
- A V2 viewer. "Show all addons" stays a player setting.

## Approaches

1. **Share the choice screen's forms** (chosen). They edit a choice or an addon,
   so fixes reach both screens. It means changing working choice code.
2. **Separate addon copies.** The choice screen stays untouched, but there is
   near-duplicate code to keep in step.
3. **One generic component editor** for choices, addons and buttons. The tidiest
   end state, but far more than this screen needs.

## Format

A new component on addons:

```ts
'selection-mode': { type: 'selection-mode'; mode: 'auto' | 'manual' }
```

Absent means `auto`, so a new addon is automatic.

- `auto`: the addon is active whenever it is visible to the rules and its
  requirements are met. The player does nothing.
- `manual`: the player toggles it, and can only while its requirements are met.

`visibility` and `requirements` are independent of each other and of the mode.

Change the format in place, with no upgrade code (see `CLAUDE.md`).

## V1 import

An imported addon gets:

- `selection-mode` with `mode: 'auto'`.
- `visibility` from its requirements, as today.
- `requirements` from the same list, converted as a choice's are, with mode
  `all`. Player-facing texts and the hidden flag are kept.

The `addon-labels` warning goes away. An addon with no requirements gets neither
condition. The two copies are independent; editing one leaves the other.

## Screen

```
Name [Burning Hands      ]   ID [a_x1]

Header      (image) Title [...]  Text [...]
Selection mode  (o) Automatic   ( ) Player toggles
Visibility  Fire Magic is selected                 [remove]
Requirements                        Scores
  Required all: Fire Magic            Cost 2 CP
  [+]                                 [+]
Addon styles  [ ... ]
```

- The header, style, score and requirement forms are the choice screen's, made
  to work with both object types. The style list offers `addon` styles.
- Every feature of an object is a component, in the editor too: the selection
  mode sits with the other components. It is always shown.
- Visibility, requirements and scores are shown only when the addon has the
  component. A new addon therefore shows none of them until components can be
  added.
- Removing the visibility condition removes the component. Editing it uses the
  existing condition editor.
- The image is shown if there is one; its overlay does nothing, as on choices.
- The screen respects read-only mode, and edits are drafted and saved like a
  choice's.
- The choice screen gains the visibility box too, for choices that have the
  component, because the forms are shared.

## Code structure

Code and layout are shared through components, and each object type keeps its
own. For example, `ChoiceHeaderForm.vue` and `AddonHeaderForm.vue` both import
and use one shared header component. This keeps the layout consistent while each
screen stays explicit about what it shows.

The editor is a work in progress: this is one piece of it, and does not need to
leave addons fully editable.

## Docs

Update `docs/formats/v2.md` (component table, meaning of the modes) and
`docs/v2-features.md`.

## Left to the builder

Where the shared components live and what they are called, and the exact layout
and controls.
