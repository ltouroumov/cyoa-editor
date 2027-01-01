# Editor navigation design

## Intent

Give every element of a V2 project a place in the editor's navigation, with stub
screens where nothing exists yet. This is groundwork for building those sections
later, and a way to get a feel for the navigation with everything present. The
legacy editor is messy, with nested configuration modals; this one should be
friendlier.

**Not goals:** building any section's editing features, changing the V2 format,
or restyling existing screens.

## Approaches

| | Layout | Trade-off |
|---|---|---|
| **A (chosen)** | Top bar with grouped menus | Keeps navigation out of the way; most sections are behind a menu |
| B | Sidebar listing every section | All visible at once; costs a permanent column |
| C | Icon rail and second panel | Most room to grow; two levels deep |

A was chosen because it keeps the navigation out of the way, and nested menus
are a familiar pattern.

## Menu bar

| Menu | Entry | Screen | Root (in the URL) |
|---|---|---|---|
| Content | (no submenu) | Pages, existing | `content` |
| Logic | Scores | Existing | `scores` |
| | Variables | Stub | `variables` |
| | Groups | Stub | `groups` |
| | Words | Stub | `words` |
| Design | Styles | Existing | `styles` |
| | Images | Existing Media screen | `media` |

- Content goes straight to the pages. Logic and Design only open their
  menu; one menu is open at a time, and choosing an entry or clicking outside
  closes it. This replaces the separate "…" button.
- The menu holding the current section is highlighted, and so is the entry.
- The drawer (project details, history, import, saving, close), search and
  clipboard stay as they are.

There is no Settings menu, so that nothing has two places to be set:

- **Default styles** belong to the Styles screen, which already highlights them.
- **Pages and backpack settings** belong to the Pages screen.
- **Project details** stays in the drawer.

None of these change in this work.

## Later: the Pages screen

Ideas to start from when it is worked on; the layout is still open.

- **Navigation:** editing the project's navbar, for multiple pages.
- **Main pages:** the ones in the navigation.
- **Special pages:** used for things like sub-choices.
- **Backpack:** possibly with several tabs. `config.backpack` names a single
  page today, so this may need a format change.

## Stub screens

One shared component: the section's name, a line saying what it will hold, and
that it is not built yet. Each stub has its breadcrumb and no action buttons.

## Addons and buttons

They are reached from inside content, not from the menu.

- Each gets a stub edit screen and a breadcrumb with its name.
- A button card's name becomes clickable, as an addon's already is.
- Fix: the addon card passes `choiceId` where `addonId` is expected, which puts
  `object:undefined` in the URL and `???` in the breadcrumbs.
- Reloading, project search and takeover by another tab must restore or drop
  these screens like any other.

## Decided by Claude, check these

- The group names (Logic, Design) and "Images" for Media.
- Existing roots keep their names, so current URLs still work.
- A URL with an unknown root opens Content.

## Done when

- Every entry above leads to its screen, and reloading stays on it.
- Addon and button screens open, show a breadcrumb and survive a reload.
- Tests cover the addon and button URL round trip; `yarn test` and `yarn lint`
  pass.
- `docs/v2-features.md` (Navigation) matches the result.

## Left to the builder

How the section list is shared between the menu, breadcrumbs and screen
dispatch.
