# Viewer styling support

Date: 2026-12-26
Status: awaiting approval

## Intent

Full styling support is the feature players of this viewer ask for most. A project
author's style settings should all have a visible effect in the viewer.

This is the first of a series that closes the viewer's parity gaps, in this order:
**styling** (this document) → row layouts → words → variables → buttons → player
image upload → rare features and unmeasured items.

## Goals

- Every V1 style setting listed under "Settings in scope" has a visible effect.
- Settings work at all three levels: project, private row style, private choice style.
- Each style rule can be tested without a browser.

## Non-goals

- A 100% visual match with the legacy viewer. Spacing, layout and defaults stay ours.
- Editor (V2) styling.
- Row templates and half-width rows (next sub-project).
- The backpack modal itself, including `backPackWidth`. It is due a redesign.
  All other styles do apply to the body where the choices are displayed.
- Hardening against hostile project files. Not a priority for now.
- Row button padding (`rowButtonXPadding`, `rowButtonYPadding`): there are no
  button rows yet, so it moves to the buttons sub-project.
- Loading web fonts. Font names are passed to CSS as now.

## Anti-goals

- A project that looks fine today must not become unreadable or lose its
  selected or blocked indication.
- Choosing or toggling must not get slower. Do not compute styles per choice in
  components.

## Constraints

- Viewer only. Logic goes in `app/lib`; components only wrap it.
- V1 format. Project files are loaded with `JSON.parse` and are not validated, so
  any setting can be absent. An absent setting means "off" and must never produce
  `undefined` in the CSS.
- New fields in the V1 types must be optional in `app/lib/import/schema/v1-format.ts`,
  so projects without them still import into the editor.
- Image URLs are quoted in CSS so that ordinary URLs and data URIs work.

## Approaches

| Approach | For | Against |
|---|---|---|
| 1. Extend the Handlebars template in `engine.ts` | Smallest change | Combining many toggled values in template syntax is messy and hard to test |
| **2. Plain TypeScript, one function per CSS variable (chosen)** | Testable; combining values is ordinary code | Working settings have to be moved |
| 3. Inline styles per element, as legacy does | Easy to compare with legacy | Every choice computes its own styles; risks the slowness just fixed |

Approach 2 was chosen for how well it handles settings that interact.

## Design

### Engine

Each style block is a plain typed object, keyed by CSS variable name:

```ts
const objVariables: Record<string, (s: ObjStyles) => string> = {
  '--obj-border': (s) => border(s, 'objectBorder'),
  '--obj-filter': (s) => dropShadow(s, 'object'),
  '--obj-selected-filter': (s) =>
    join(dropShadow(s, 'object'), filters(s, 'selFilter')),
};
```

`gen()` walks the entries and writes them into the same selector blocks as today.
Borders, corner radii, shadows and filter lists are shared helpers. Handlebars is
removed if nothing else uses it.

First, tests record the variables the current engine produces. The rewrite must
keep them, except for the deliberate changes below.

### Settings in scope

| Area | Settings | Notes |
|---|---|---|
| Choice filters, selected and blocked | `selFilter*`, `reqFilter*`: Blur, Bright, Cont, Gray, Hue, Invert, Opac, Satur, Sepia, each with `IsOn` | Units: blur `px`, hue `deg`, saturate is a plain number, the rest `%`. Addons use the blocked filters too |
| Shadows | `rowDropShadow*`, `objectDropShadow*` | CSS `drop-shadow`. Shares `filter` with the filter lists, so selected and blocked states repeat the shadow |
| Gradients | `rowGradient`, `objectGradient`, `objectGradientOnSelect`, `objectGradientOnReq` with `rowGradientIsOn`, `objectGradientIsOn` | Value is the argument list of `linear-gradient()` |
| Background images | `backgroundImage`, `rowBackgroundImage`, `objectBackgroundImage` | Repeating. A gradient takes precedence over an image, as in legacy |
| Choice image | `objectImgBorder*`, corner radii, `objectImgOverflowIsOn` | |
| Row image | `rowImgBorderRadius*` | |
| Overflow | `objectOverflowIsOn`, `rowOverflowIsOn` | Controls clipping to the rounded corners. The "More…" truncation of long choices is layout and is unchanged |
| Multi-choice control | `multiChoiceTextFont`, `multiChoiceTextSize` | Text and buttons take `scoreTextColor` |
| Point display | `barTextFont`, `barTextSize`, `barTextColor`, `barTextMargin`, `barTextPadding`, `barBackgroundColor`, `barMargin`, `barPadding`, `barPointPos`, `barPointNeg` | Applied to the score strip only, not the whole menu bar. `barPointPos`/`barPointNeg` are `{ hex }` objects |

When a choice is both eligible and selected, the selected style applies. When its
requirements fail, the blocked style applies.

### Backpack

Everything except the width applies to the backpack body, even where the result
is not pretty.

- A backpack row's private style applies to its heading (title, background,
  border, shadow and the rest) and to the choices listed under it. This is new:
  today only project styles and private choice styles reach the backpack.
- A choice's private style wins over the backpack row's. The style of the row the
  choice came from is not used, as in legacy.
- Image and HTML export show the same styles.
- Exception: choices keep the non-selected style in the backpack, as they do now.

### Added by my judgement

The parity tracker defers these as visual. "Full styling support" covers them. Strike any you do not want.

- Point type colours: `pointColorsIsOn`, `positiveColor`, `negativeColor`
  (`{ hex }` objects), applied to score labels on choices. The score strip uses
  `barPointPos`/`barPointNeg`.
- Point type icons: `iconIsOn`, `image`, `iconWidth`, `iconHeight`, `imageOnSide`,
  `imageSidePlacement`.

### Fixes

- The viewer reads `rowOverFlowIsOn`; projects write `rowOverflowIsOn`. Rename it
  in the types, schema and engine.
- `ViewProjectRow` sets the class `hasPrivateStyle`, while the project-level rules
  exclude `hasPrivateStyling`. Use one name.

### Settings that already work

A setting mentioned in the code is not necessarily applied correctly. Every setting
the legacy viewer reads gets checked, and any that does nothing is fixed here.

One existing behaviour is kept: the selected background colour needs
`selBgColorIsOn`, although legacy ignores that toggle.

## Testing

- Unit tests per helper and per variable block: on, off, absent.
- One test project in the repository that turns on every setting in scope at
  project, row and choice level.
- A visual check of that project and of the large sample in the browser: project
  view, backpack, search results, choice details, and backpack image/HTML export.
- Check that toggling a choice in the large sample is no slower than before.

## Documentation

Update `docs/feature-parity.md`: retag the rows, change the scope note so that
styling support is in scope while pixel fidelity is not, and recount.

## Left to the builder

File layout inside `app/lib/viewer/style/`, helper names, CSS selectors, how the
point-display variables reach the score strip, and how the work is split into
commits.

## Known limits

- Style values from a project file are written into CSS without sanitising.
- Background images are not added to the offline image cache.
- Usage numbers come from 156 projects sampled from a public index. Several of the
  most common settings are switched on by default by the legacy creator.
