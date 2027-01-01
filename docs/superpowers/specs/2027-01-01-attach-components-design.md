# Attaching and removing components

## Intent

An object's features are components, but the editor cannot add one: a new
choice or addon stays almost empty. Let the author attach and remove
components, offering only those that fit the object's type. Give pages the same
display and choice conditions that rows have.

## Goals

- One catalog says, for every component type, its name, which objects accept it
  and its starting value.
- Choices, addons and rows have an "Add component" control. It lists what fits
  the type and is not attached yet.
- Every attached component can be removed.
- A component without an editing form shows a box with its name, "no editor
  yet" and a remove button.
- Pages have `display` and `choices` conditions, edited on the page screen.

## Not included

- Editing forms for the components that have none.
- A button edit screen. Buttons are in the catalog only.
- Any change to how row visibility is stored: it stays `requirements.display`.
- A V2 viewer.

## Approaches

1. **A catalog with one entry per component** (chosen). Names, allowed objects
   and starting values are in one place, and the compiler can require an entry
   for every component type.
2. **A list of components per object type.** Reads like the docs table, but
   names and starting values live elsewhere and an omission goes unnoticed.
3. **Also narrow the TypeScript component map per object type.** Catches a wrong
   component at compile time, including in the V1 import, but changes the shared
   types and forms for a mistake the menu already prevents. It can be added to
   either of the others later.

## Catalog

In `app/lib/editor`. Roughly:

```ts
'multi-select': {
  label: 'Multi-select',
  on: [ObjectType.choice],
  create: () => ({ type: ComponentType.MultiSelect }),
},
```

Which objects accept what follows the table in `docs/formats/v2.md`:

- Choice: every component below except `backpack-view` and the button actions.
  That is scores, requirements, visibility, multi-select, display-only,
  image-upload, draw-weight, groups, grants, granted, excludes, adjust-limit and
  multiply-score.
- Addon: scores, requirements, visibility, selection-mode.
- Button: requirements, visibility, and the actions `draw`, `roll-score`,
  `toggle` and `reset`. Once it has one action, no other is offered.
- Row: backpack-view, groups.
- Page: none. Pages get no `components` field; accepting none is all the
  catalog says about them.

An object has at most one component of each type.

## Editor behaviour

- The row screen gains a Components section. Choice and addon screens already
  have one.
- Adding attaches the component with its starting value. Starting values are
  the neutral ones: empty lists and references, documented defaults (draw weight
  100), and an empty "all of" for conditions, which always holds and, unlike
  `always`, can be edited in the condition editor.
- Removing asks for confirmation. The visibility message no longer says the
  condition cannot be added back.
- Selection mode stays as it is on addons: always shown, with no remove button
  and no menu entry, because an absent one means `auto`.
- Read-only mode disables adding and removing. Both are drafted and saved like
  other edits.
- A button's action is removable like any component. A button without one is
  not valid, which the button screen will have to handle.

## Page conditions

```ts
requirements: {
  display?: ConditionTerm; // hides the page, keeps its picks
  choices?: ConditionTerm; // when false, its choices are deselected
};
```

The meaning matches rows, applied to everything on the page. A hidden page also
leaves the navbar or the backpack tabs. Pages have no `allowedChoices`.

The page screen edits the two conditions the way the row's Requirements section
does, sharing the controls. New, default and imported pages have
`requirements: {}`.

Change the format in place, with no upgrade code (see `CLAUDE.md`).

## Docs

Update `docs/formats/v2.md` (page conditions) and `docs/v2-features.md`.

## Left to the builder

Names and placement of files and components, the look of the menu and the
placeholder box, and what a runtime does when the start page is hidden (note it
as open in the format docs).
