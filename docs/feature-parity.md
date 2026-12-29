# Feature Parity Tracker

Tracks functional parity between the **legacy** Interactive CYOA Creator
(abandoned Vue 2 app; decompiled sources kept locally under `intcyoacreator/`,
not in this repo) and the **ICC-Neo** project in this repo.

ICC-Neo has two independent sides, tracked separately on every row:

- **viewer** — runtime in `app/components/viewer` / `app/composables/viewer`.
  Reads the **legacy (V1) format** directly for MeanDelay iCYOA compatibility.
- **editor** — authoring prototype in `app/components/editor` /
  `app/lib/types/v2`. Uses the **Neo (V2) format**, which is
  deliberately more expressive than V1 and still unfinalised.

## Scope

- **In scope:** functional capability parity — can a project express the same
  behaviour, and does the target honour it at runtime / on authoring. In the
  viewer this includes styling: every style setting should have a visible effect.
- **Out of scope:** pixel fidelity. Spacing, layout and defaults are Neo's own.
- **Standard (text-adventure) CYOA mode** — the legacy app also had a non-image
  "Standard CYOA" mode (chapters → pages → children, branching redirects). ICC-Neo
  and MeanDelay's hosted iCYOA are image-CYOA only. Listed as not
  applicable at the bottom.

## Legend

`- <capability> — viewer: [<status>] · editor: [<status>]`

| Status       | Meaning                                                            |
|--------------|-------------------------------------------------------------------|
| `[Done]`     | Fully supported.                                                  |
| `[Partial]`  | Partly supported; gap noted after the line.                       |
| `[Missing]`  | Legacy has it, this side does not.                                |
| `[Deferred]` | Intentionally left out (reason noted).                            |
| `[N/A]`      | Concept does not apply to this side / format.                     |
| `[?]`        | Not yet verified against code — confirm and retag.               |

**Progress counters:** each category header shows `viewer: done/in-scope;
editor: done/in-scope`. *In-scope* = rows for that side that are neither `[N/A]`
nor `[Deferred]`. Only `[Done]` counts toward *done* — `[Partial]`, `[Missing]`
and `[?]` do not. Recompute the affected header when you retag a row.

**Maintenance:** edit a status inline when it changes; add rows under the right
section; keep "Last reviewed" current on a sweep.

Last reviewed: 2026-12-29 (editor column updated for the V2 format and V1 import; before that, result rows, counters and project download checked with
`docs/samples/rare-features-test.json`; button rows checked in the browser with
`docs/samples/buttons-test.json`; viewer styling on 2026-12-26 with
`docs/samples/styling-test.json`, layouts with `layout-test.json`; the editor column and most other `[Done]` rows
were not re-audited)

Overall: **viewer 102/102 · editor 21/106**

---

## Content model (viewer: 6/6; editor: 3/8)

- Rows — viewer: [Done] · editor: [Done]
- Choices (`objects[]`) — viewer: [Done] · editor: [Done]
- Addons under a choice (`addons[]`), each with own image + conditions — viewer: [Done] · editor: [Done]
- Nested choices / sub-choice picking — viewer: [N/A] · editor: [Missing] — not in V1; V2 "planned features" list it
- Info rows (`isInfoRow`: choices shown but not selectable) — viewer: [Done] · editor: [Partial] — format and import only
- Result rows (`isResultRow`: a row that renders every currently-selected choice inline, optionally filtered by `resultGroupId`) — viewer: [Done] · editor: [Partial] — `resultRow.ts`; honours `resultShowRowTitle`, `choicesShareTemplate` and `textIsRemoved`; editor: format and import only
- Button rows (`isButtonRow`) — viewer: [Done] · editor: [Partial] — see "Button rows" section; editor: format and import only
- Chapters (`app.chapters`) — viewer: [N/A] · editor: [N/A] — Standard-CYOA only, always empty in image projects
- Pages / multiple screens — viewer: [N/A] · editor: [Partial] — V2 `page` object type exists; "only one page supported" today. Not a V1 concept.

## Groups (viewer: 3/3; editor: 0/3)

- Choice group membership (`obj.groups[]`) — viewer: [Done] · editor: [Partial] — viewer uses the first group id to bucket selections in the Backpack; editor: format and import only
- Row result-group id (`row.resultGroupId`) — viewer: [Done] · editor: [Partial] — Backpack rows whose `resultGroupId` matches a group collect that group's selected choices, with per-group score subtotals; editor: format and import only
- Group id usable as a target of "deactivate other choice" (deselect a whole group) — viewer: [Done] · editor: [Partial] — `resolveDeactivateTargets` expands a `deactivateThisChoice` token that is a row `resultGroupId` or a declared group id into its member choices; editor: format and import only

## Backpack (viewer: 7/7; editor: 0/3)

- Backpack view (summary of selected choices, grouped) — viewer: [Done] · editor: [Partial] — format and import only
- Backpack rows authored as normal rows (`backpack[]`, same shape as `rows[]`) — viewer: [Done] · editor: [Partial] — format and import only
- Per-group score subtotals in the backpack — viewer: [Done] · editor: [N/A]
- Export backpack as image (PNG, zipped in parts when large) — viewer: [Done] · editor: [N/A]
- Export backpack as standalone HTML — viewer: [Done] · editor: [N/A]
- Backpack styling (`Manage Backpack Design`, `backPackWidth`) — viewer: [Done] · editor: [Partial] — row and choice styles apply to the backpack body; `backPackWidth` caps the backpack panel on screen, not the exports; editor: format and import only
- "Import selected choices from an id list" dialog (`importedChoicesIsOpen` / ActivatedViewer) — viewer: [Done] · editor: [N/A] — superseded by build codes + saved builds

## Choice selection behaviour (viewer: 8/8; editor: 1/8)

- Single-select choice — viewer: [Done] · editor: [Done]
- Non-selectable choice (`isNotSelectable`) — viewer: [Done] · editor: [Partial] — format and import only
- Multi-select choice, point-sum backed (`isSelectableMultiple` + `multipleScoreId`) — viewer: [Done] · editor: [Partial] — V2 `MultiSelectComponent`; backing model differs
- Multi-select choice, own-counter backed (`isMultipleUseVariable` + `multipleUseVariable`) — viewer: [Done] · editor: [Partial] — format and import only
- Multi-select min / max (`numMultipleTimesMinus` / `numMultipleTimesPluss`) — viewer: [Done] · editor: [Partial] — `minAmount` / `maxAmount`
- Per-row choice limit (`allowedChoices`), auto-deselecting oldest over the limit — viewer: [Done] · editor: [Partial] — field on `RowRequirements`; enforcement unverified
- Choice raises/lowers another row's limit on select (`addToAllowChoice` / `idOfAllowChoice` / `numbAddToAllowChoice`) — viewer: [Done] · editor: [Partial] — format and import only
- Row auto-deselects its choices when its own requirements stop being met (`deselectChoices`) — viewer: [Done] · editor: [?] — folded into `clearIncompatibleChoices`'s existing fixed-point loop (`resolveRowDeselectIds` in `rowDeselect.ts`): each iteration drops every selected choice belonging to a `deselectChoices` row whose own `requireds` fail against that iteration's snapshot, alongside the existing per-object requireds prune, so the same loop provides the transitive cascade for free. Runs identically for interactive selects and bulk build/code import, like legacy's per-render `checkIfDeselect` (`imageCyoaViewer/Row.vue`), except that on rows with a choice limit legacy only deselects when the row is at that limit (deliberately not ported). Unlike `cleanACtivatedOnSelect`/belowZero which are legacy interactive-only quirks; editor: imports as the row's choice condition

## Choice "functions" (on-select / on-deselect actions) (viewer: 8/8; editor: 0/8)

- Activate & lock other choices (`activateOtherChoice` / `activateThisChoice`, comma list) — viewer: [Done] · editor: [Partial] — format and import only
- Deactivate other choices (`deactivateOtherChoice` / `deactivateThisChoice`, comma list) — viewer: [Done] · editor: [Partial] — matches choice ids, row `resultGroupId`, and declared group ids (`resolveDeactivateTargets`); like legacy, runs on select only; editor: format and import only
- Reset all selections on select (`cleanACtivatedOnSelect`) — viewer: [Done] · editor: [Missing] — `setSelected` seeds the pipe from an empty selection when a flagged choice is selected interactively, so only that choice and its `activateOtherChoice` targets survive; derived state (points, allowed-choice deltas, multi-use counts) resets for free. Bulk build/code import bypasses it, matching legacy; editor: no equivalent; the import drops it with a warning
- Multiply a point type on select (`multiplyPointtypeIsOn` + `pointTypeToMultiply` + `multiplyWithThis`, where `multiplyWithThis` may be a constant or another point type id) — viewer: [Done] · editor: [Partial] — folded into `pointsForSelection` as `round((startingSum + gain) · Π multipliers / Π dividers − cost)`: multipliers scale the point *gain* before *costs* subtract, so it composes with additive scores. `collectPointMutators` gathers the ops from selected choices, `resolvePointTotals` (in `pointMutators.ts`) evaluates them; `multiplyPointtypeIsId` refs resolve via DFS/memo in dependency order, a reference cycle falling back to the referenced type's raw starting sum. Rounding hits only point types that carry a multiplier/divider. Pure recompute ⇒ auto-reverses on deselect and on build/code import; editor: format and import only
- Divide a point type on select (`dividePointtypeIsOn` + `pointTypeToDivide` + `divideWithThis`) — viewer: [Done] · editor: [Partial] — same `resolvePointTotals` pipeline; `divideWithThis` is a constant only (legacy has no id form), and a `0` / `NaN` divisor is dropped in `collectPointMutators`; editor: format and import only
- Set a Word's replacement text on select vs deselect (`textfieldIsOn` / `idOfTheTextfieldWord` / `wordChangeSelect` / `wordChangeDeselect`) — viewer: [Done] · editor: [Partial] — the viewer works phrases out from the current selection, so `wordChangeDeselect` is deliberately unused; editor: format and import only
- Score-dependency cascade: re-evaluating this choice re-toggles any selected choice whose *score* condition references it ("Scores Updated On …" notice) — viewer: [Done] · editor: [Missing] — covered structurally, not ported literally. Legacy bakes score deltas into `startingSum` at select time, so a later change to a referenced id leaves a stale total; its repair is to *deselect* every choice with an `X`-referencing conditional score (recursively) and pop a snackbar. Neo never bakes: `usePoints.computePointsForSelection` recomputes every total from zero each change, running `buildConditions(score)` against the live selection, and `clearIncompatibleChoices` transitively drops any choice that thereby becomes invalid. The legacy deselect-cascade + toast are deliberately omitted — they exist only to paper over non-reactive scoring and are actively harmful with conditional scores on drawbacks (e.g. a difficulty system where switching difficulty would wipe every drawback)
- Object-level button (`isButtonObject`) — viewer: [Done] · editor: [Partial] — legacy only makes such a choice unclickable; editor: format and import only

## Button rows (viewer: 9/9; editor: 0/9)

- Button row with custom label (`isButtonRow` / `buttonText` / `buttonId`) — viewer: [Done] · editor: [Partial] — format and import only
- Toggleable vs permanent button (`buttonType`) — viewer: [Done] · editor: [Partial] — format and import only
- "Select N random choices" (`buttonRandom` / `buttonRandomNumber`) — viewer: [Done] · editor: [Partial] — draws only from choices that could be clicked, unlike legacy; editor: format and import only
- Weighted random (`isWeightedRandom` + per-choice `randomWeight`) — viewer: [Done] · editor: [Partial] — format and import only
- Random range (`randomMin` / `randomMax`) — viewer: [Done] · editor: [Partial] — format and import only
- "Only pick from unselected choices" (`onlyUnselectedChoices`) — viewer: [Done] · editor: [Partial] — rolls never draw a selected choice, so the flag is not read; editor: format and import only
- "Button usable only if the row has no selection" (`onlyIfNoChoices`) — viewer: [Done] · editor: [Partial] — format and import only
- Button adds a sum to a point type (`btnPointAddon` / `pointTypeRandom`) — viewer: [Done] · editor: [Partial] — implemented by the legacy creator only; pressing again re-rolls; editor: format and import only
- Button bound to a boolean toggle variable (`variables[]`; `row.buttonRandom` false path) — viewer: [Done] · editor: [Partial] — the only real "variable" behaviour in the legacy image viewer. A button row names a variable id; clicking the button toggles that id in `activated`, and conditions referencing the id then resolve through the ordinary selected-id check. Legacy's `variables[].isTrue` field is dead (rendered `disabled`, never written, never read) — moved here from "Requirements & conditions". **Neo note:** do not emulate by pushing synthetic ids into the selection set; model toggle variables as their own runtime state that `conditions.ts` can read alongside `selected` / point totals.; editor: format and import only

## Scoring & points (viewer: 12/12; editor: 5/12)

- Point types with starting sum (`pointTypes[]` / `startingSum`) — viewer: [Done] · editor: [Done] — V2 `ProjectScore.defaultValue`
- Additive scores on choices (`scores[]` / `value`) — viewer: [Done] · editor: [Done] — V2 `ObjectScore` `type: gain | cost`
- Absolute "set" score (`type: set`) — viewer: [N/A] · editor: [Done] — Neo extension; V1 is additive only
- Conditional scores (score-level `requireds`) — viewer: [Done] · editor: [Done] — V2 `activeWhen`
- Score show / hide (`showScore`) — viewer: [Done] · editor: [Done] — V2 `hidden`
- Point type shown only once an id is selected (`activatedId`) — viewer: [Done] · editor: [Partial] — approximated by `ProjectScore.activeWhen`; confirm semantics
- Multi-select scores scale with the pick count — viewer: [Done] · editor: [?]
- Per-score before/after label text (`beforeText` / `afterText`) — viewer: [Done] · editor: [Partial] — V2 lines have `beforeText` / `afterText`; editing not re-verified
- Clamp at zero — block a selection that would push a point type below zero (`belowZeroNotAllowed`, enforced in `checkPoints`) — viewer: [Done] · editor: [Partial] — `violatesBelowZero` guard in `setSelected` rejects an interactive select whose totals would go negative for a flagged point type; bulk import bypasses it, matching legacy; editor: format and import only
- `+` / `-` sign prefix and its inversion (`plussOrMinusAdded` / `plussOrMinusInverted`) — viewer: [Done] · editor: [Partial] — `applyScoreSign` in `scoreSign.ts` ports the legacy `ObjectScore` badge: magnitude only, with an optional sign when `plussOrMinusAdded` is set (legacy-default polarity: negative value shows `+`, `plussOrMinusInverted` flips it). Row/point-bar totals keep the real signed value, matching legacy; editor: format and import only
- Positive / negative point colours (`pointColorsIsOn` / `positiveColor` / `negativeColor`, plus `barPointPos` / `barPointNeg` on the bar) — viewer: [Done] · editor: [Partial] — score labels use the point type colours, the score strip uses `barPointPos` / `barPointNeg`; editor: format and import only
- Point type icon / image (`iconIsOn` / `image` / `imageOnSide` / `imageSidePlacement`) — viewer: [Done] · editor: [Partial] — shown beside score labels; editor: format and import only
- Fixed point bar showing all (gated) point types — viewer: [Done] · editor: [N/A] — `ViewScoreStatus` / `RowScores`

## Requirements & conditions (viewer: 8/8; editor: 5/8)

- Require selected id, AND of up to four (`type: id`, `required: true`, `reqId`..`reqId3`) — viewer: [Done] · editor: [Done] — V2 `isSelected` / `allOf`
- Incompatible with id(s) (`type: id`, `required: false`) — viewer: [Done] · editor: [Done] — V2 `isNotSelected`
- OR group (`type: or` / `orRequired[]`) — viewer: [Done] · editor: [Done] — V2 `anyOf`
- Nested sub-conditions (`requireds` on a term) — viewer: [Done] · editor: [Done] — V2 `allOf` / `anyOf` nesting
- Points threshold (`type: points`, operators `> >= == <= <`) — viewer: [Done] · editor: [Partial] — `conditions.ts` compiles a `points` term against live point totals threaded into the condition fn; legacy operator numbering `1:> 2:>= 3:== 4:<= 5:<`, absent operator ⇒ `>=`; `required: false` cleanly inverts the term. V1→V2 import still falls through; V2 has no score predicate; editor: format and import only
- Point comparison of two point types (`type: pointCompare`, `reqId` vs `reqId1`) — viewer: [Done] · editor: [Partial] — same mechanism; `pointCompare` uses its own legacy numbering `1:> 2:== 3:>=`; editor: format and import only
- Requirement display text (`showRequired` / `beforeText` / `afterText`, resolves ids and point names to titles) — viewer: [Done] · editor: [?] — point terms read `Points < 10` / `Points > Mana`; legacy omits the operator and shows nothing for comparisons
- Transitive incompatibility resolution (deselecting A cascades to anything that needed A) — viewer: [Done] · editor: [N/A] — `clearIncompatibleChoices`; a Neo improvement over legacy's ad-hoc handling
- Split row-display condition vs choice-eligibility condition — viewer: [N/A] · editor: [Done] — Neo improvement (`RowRequirements.display` vs `.choices`); V1 has one list

## Visibility of blocked content (viewer: 3/3; editor: 0/3)

- Blocked choice shown with a "requirement" filter (blur/dim/etc.) — viewer: [Done] · editor: [Partial] — format and import only
- Blocked choice hidden entirely (`reqFilterVisibleIsOn`) — viewer: [Done] · editor: [Partial] — `resolveReqFilterVisible` (in `reqFilterVisible.ts`) resolves the styling flag through the same choice → row → project cascade the style engine applies (`StyleObj` / `StyleRow` containers over the global `:not(.hasPrivateStyling)` rules); `ViewProjectObj` drops a blocked choice from the row with `v-if` when it is set. Legacy's buggy top-level `object.reqFilterVisibleIsOn` read (the field is styling-only) is normalised to `obj.styling`. Backpack contexts force `isEnabled`, so nothing hides there; editor: format and import only
- Blocked row hidden entirely — viewer: [Done] · editor: [?]

## Text & dynamic content (viewer: 5/5; editor: 1/7)

- Plain / rich (sanitised HTML) text in titles and bodies — viewer: [Done] · editor: [Done]
- Row body text (`titleText`) distinct from row title — viewer: [Done] · editor: [?]
- Words — replace a `#xx` token in any title/body with a phrase (`words[]` / `replaceText`) — viewer: [Done] · editor: [Partial] — any string is a token, not only `#xx`; V2 "planned features" mentions dynamic content; editor: format and import only
- Words — token that is a point type id interpolates that point type's live sum into the text — viewer: [Done] · editor: [Partial] — format and import only
- Words — replacement text changed at runtime by a choice (see Choice "functions") — viewer: [Done] · editor: [Partial] — format and import only
- Project default text fills (`defaultRowText`, `defaultChoiceTitle`, `defaultBeforePoint`, …) — viewer: [N/A] · editor: [Missing] — authoring convenience; values bake into the saved file
- "Change all ids to titles" bulk authoring helper — viewer: [N/A] · editor: [Missing]

## Layout (viewer: 9/9; editor: 1/9)

- Choice image layout: image top / left / right (`obj.template` 1/2/3) — viewer: [Done] · editor: [Partial] — imports as `header.layout`; no editing control verified
- Row layout: image top / right / left / bottom (`row.template` 1/2/3/4) — viewer: [Done] · editor: [?] — side layouts above 1000px, the image column sized to the image (`rowLayout.ts`)
- Force all choices in a row to share one template (`choicesShareTemplate`) — viewer: [Done] · editor: [Partial] — forces the image-top template and the row's `objectWidth` on every choice, as legacy does (`rowLayout.ts`); editor: format and import only
- Responsive fallback to single-column below ~1000px — viewer: [Done] · editor: [?]
- Row flex justification (`rowJustify` start/center/end/space-around/space-between) — viewer: [Done] · editor: [Done] — V1→V2 import maps it to V2 `RowLayoutProps.itemAlign` (all five values); viewer maps it to a `justify-*` class on the row's flex container (`rowLayout.ts`)
- Half-width rows on wide screens (`row.width`) — viewer: [Done] · editor: [?] — flagged rows pair up above 1200px, as in legacy `ImageCyoaViewer.vue`
- Per-choice / per-row width via 60-column grid (`objectWidth`, `col-*` / `w-*` classes) — viewer: [Done] · editor: [Partial] — imports the width classes onto the 60-column grid; not every width is offered
- Equalise choice heights within a row (`styling.objectHeight`) — viewer: [Done] · editor: [Partial] — global flag only (matches legacy); `false` disables the row stretch via `.obj-height-natural`; editor: format and import only
- Hide all choice text in a row (`textIsRemoved`) — viewer: [Done] · editor: [Partial] — `ViewProjectObj` gates the `.obj-text` body element on `!row.textIsRemoved`, matching `imageCyoaViewer/Object.vue` which hides only that paragraph (title, scores, requirements, addons stay). The "More…" expander is unchanged; editor: format and import only

## Styling (capability level only — visual fidelity out of scope) (viewer: 11/11; editor: 2/14)

- Global project style — viewer: [Done] · editor: [Partial] — V2 redesigned into simple / advanced / CSS frameworks; not a 1:1 port of V1's ~150 properties
- Per-row / per-choice private styling (`isPrivateStyling` + inline `styling`) — viewer: [Done] · editor: [Partial] — V2 uses shared style rules referenced by id (`styles[]`)
- Reusable style rules shared by id — viewer: [N/A] · editor: [Done] — Neo improvement
- Raw CSS / Tailwind class override — viewer: [N/A] · editor: [Done] — Neo `advanced` / `css` style types
- Backgrounds (colour + image) for project / row / choice — viewer: [Done] · editor: [Partial] — applied at project, row and choice level; remote pictures obey "hide remote images"; not added to the offline cache
- Gradient backgrounds, incl. distinct gradient when selected / blocked (`objectGradient*`) — viewer: [Done] · editor: [Partial] — format and import only
- Borders, corner radius, overflow (row / choice / row-image / choice-image) — viewer: [Done] · editor: [Partial]
- Drop shadow (row / choice) — viewer: [Done] · editor: [?]
- Selected-choice and blocked-choice image filters (blur / brightness / contrast / grayscale / hue / invert / opacity / saturate / sepia + bg colour) — viewer: [Done] · editor: [Partial] — choices keep the non-selected style in the backpack; editor: format and import only
- Per-slot text font / size / colour / alignment (row/choice/addon/score × title/text) — viewer: [Done] · editor: [Partial]
- Point-bar styling — viewer: [Done] · editor: [?] — applied to the score strip; vertical spacing is capped inside the fixed-height menu bar
- Multi-choice control styling (`Manage Multi Choice Design`) — viewer: [Done] · editor: [Partial] — format and import only
- Image object-fit / fixed container height (`objectImgObjectFillIsOn` / `objectImgObjectFillHeight`) — viewer: [Done] · editor: [?]
- Style Templates — one-click preset themes (Fall, Book, Dark, Rainbow, …) — viewer: [N/A] · editor: [Missing]

## Media (viewer: 6/6; editor: 1/7)

- Base64-embedded images — viewer: [Done] · editor: [Done] — V2 `media.images` keyed by id
- Image by URL (`imageIsUrl`) — viewer: [Done] · editor: [?]
- Image source tooltip / attribution (`imageSourceTooltip`) — viewer: [Done] · editor: [Partial] — rendered as the native `title` attribute on `ViewImage`'s `<img>`, for row/choice/addon images alike; editor: format and import only
- `imageLink` field — viewer: [N/A] · editor: [N/A] — not a runtime property: legacy binds it to a text box in the image-upload form and copies it into `image` on a "Make This The Image" click (`imageCyoa/row/ImageUpload.vue`). When `imageIsUrl` is set, the URL lives in `image`.
- Addon images — viewer: [Done] · editor: [?] — viewer support added recently (`f566469`)
- Player image-upload choice (`isImageUpload` — the player attaches their own picture) — viewer: [Done] · editor: [Partial] — a file (shrunk in the browser) or a link; the choice stays an ordinary one (cost, requirements, limits), unlike legacy where it is never selected; legacy `id/IMG#` codes round-trip; editor: format and import only
- Bulk image compression tool — viewer: [N/A] · editor: [Missing]
- Symbol / alt-code palette helper — viewer: [N/A] · editor: [Missing]
- Image caching / offline use — viewer: [Done] · editor: [N/A] — Neo-only

## Import / export / persistence (viewer: 7/7; editor: 2/7)

- Load a legacy (V1) project JSON — viewer: [Done] · editor: [Done] — editor converts V1 → V2 on import
- Export project JSON — viewer: [Done] · editor: [?] — viewer: "Download project (.json)" in Save / Load; editor exports V2; V1 round-trip export unconfirmed
- Export "finished" project as a zip with images split into a folder — viewer: [N/A] · editor: [Missing]
- Save / restore a build (selected choices) — viewer: [Done] · editor: [N/A] — Dexie `builds`
- Shareable build codes (`ImportCode` / `ExportCode`), incl. multi-select counts and uploaded images — viewer: [Done] · editor: [N/A]
- Build notes / annotations — viewer: [Done] · editor: [N/A] — Neo-only
- Download the whole rendered page as an image (`html2canvas`) — viewer: [Deferred] · editor: [N/A] — not needed; the backpack can be exported as an image
- Id / name reference list (`IdSearch`) — viewer: [Deferred] · editor: [Partial] — viewer: search is enough; editor `OmniBar`
- Free-text search over choices — viewer: [Done] · editor: [?] — Neo improvement (web-worker search)
- Project stats screen — viewer: [Deferred] · editor: [Missing] — viewer: not needed
- Multi-project library / project menu — viewer: [Done] · editor: [Done]

## Not applicable: Standard (text-adventure) CYOA mode

The legacy app had a second mode with its own components (`standardcyoa/`,
`type: "standard"` branches in `Row.vue`). ICC-Neo does not implement it and it is
not part of parity.

- Chapters → pages → nested child pages, with branching redirects — viewer: [N/A] · editor: [N/A]
- Standard-mode backpack that walks the page tree for active objects — viewer: [N/A] · editor: [N/A]

## Neo-only additions (not parity items — listed for context)

- Build notes / annotations; image cache & offline mode (viewer)
- Free-text web-worker search; transitive incompatibility resolution (viewer)
- Shared style rules; advanced / raw-CSS style frameworks (editor)
- `set`-type scores; split row display vs eligibility conditions (editor)
- Multi-page / multi-screen projects (editor, planned)
