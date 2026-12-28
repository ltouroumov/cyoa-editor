# Backpack modal redesign

## Intent

With a project's backpack styling applied, the standard modal frame (header,
padding, dark background) looks ugly around it. The modal should get out of the
way: a panel that is only the backpack, with the controls around it.

This is a small change to the viewer's `BackpackModal.vue`.

## Goals and non-goals

- Goal: use the dialog's headless mode (`#container` slot), as the search and
  object modals do.
- Goal: the panel carries the project's backpack styling edge to edge, with no
  app frame around it, also when there are only a few choices.
- Non-goals: changes to the choice list (`BackpackView`), to the downloaded
  image, HTML and Markdown files, or to how build codes and text are produced.
- Anti-goal: a phone layout where side buttons squeeze the choices.

## Layout

Wide screens:

```
 (▣)  ┌──────────────────────────────┐  (✕)
 (<>) │ points                       │
 (M↓) │ choices, on the project's    │
 (⚙)  │ background (scrolls)         │
      ├──────────────────────────────┤
      │ ▸ Save / Load                │
      └──────────────────────────────┘
```

Narrow screens (phones):

```
(▣)(<>)(M↓)(⚙)          (✕)
┌───────────────────────────┐
│ choices, full width       │
│ ▸ Save / Load             │
└───────────────────────────┘
```

## Behaviour

- **Buttons:** round icon buttons for Image, HTML, Markdown and Settings, each
  named on hover and to screen readers. Image and HTML are disabled while an
  export runs, as today. Settings opens a popover with the same four switches.
- **Title:** the visible "Choices" heading is removed.
- **Export messages:** progress with Cancel, export errors and the
  missing-image warning appear in a small card floating at the top of the panel,
  only when there is something to say.
- **Save / Load drawer:** pinned to the bottom of the panel, holding import
  code, export code and the plain-text export. It starts folded each time the
  backpack opens. Open, it takes at most about half the panel height and scrolls
  inside; its columns stack on narrow screens.
- **Closing:** the ✕ button, Escape or a click on the dimmed page. Closing
  cancels a running image export, as today.

## Approaches

What surrounds the backpack:

- One sheet: project background fills the panel, buttons inside its left edge.
  Looks like one piece, but the controls sit on the project's styling.
- **Floating buttons (chosen):** the panel is only the backpack and the controls
  sit on the dimmed page. Cleanest; costs width, hence the phone layout.
- Full screen: most room, but feels like a separate page.

Where save/load lives:

- **Drawer inside the panel (chosen):** always in reach; covers part of the
  choices while open.
- Separate block under the panel: matches the floating buttons, but shrinks the
  backpack while open.
- End of the choice list: most room, but only found by scrolling.

The user chose floating buttons and the drawer.

## Left to the builder

Icons, the breakpoint between the two layouts, how the fold is built, and
whether the drawer or buttons become their own components.

## Checking it

By eye in the running viewer, on a project with its own backpack styling, at a
wide and a phone width: with no, few and many choices; drawer folded and open;
an image export running; `yarn lint` passes.
