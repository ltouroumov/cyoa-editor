# V2 Feature Tracker

What the [V2 format](formats/v2.md), the editor and a future V2 viewer can do,
today and in the plan. It also replaces the old V1 feature parity tracker.

Last reviewed: 2026-12-31. Statuses come from reading the code, not from trying
each feature in the browser.

## Reading the tables

| Status       | Meaning                                                |
|--------------|--------------------------------------------------------|
| `[Done]`     | Fully supported.                                       |
| `[Partial]`  | Partly supported; the note says what is missing.       |
| `[Stub]`     | There is a button or screen that does nothing.         |
| `[Missing]`  | Not supported yet.                                     |
| `[Deferred]` | Left out on purpose.                                   |
| `[N/A]`      | Does not apply.                                        |

- **Format:** the V2 types and schema can express it.
- **Editor:** an author can create and change it. Data that only survives import
  and saving counts as `[Missing]`.
- **Viewer:** a player sees it work from a V2 project. No viewer reads V2 yet,
  so this is `[Missing]` throughout.
- ***(planned)*** marks features that neither V1 nor the V2 schema has yet.

The current viewer plays **V1** projects and supports every V1 feature listed
here, except those under [V1 viewer gaps](#v1-viewer-gaps). Where V1 behaviour is
subtle, the notes point to [V1 behaviour reference](#v1-behaviour-reference),
which a V2 viewer should read before reimplementing it.

The Standard (text-adventure) CYOA mode of the legacy app is not a goal, now or
later.

---

# Editor application

## Library

| Feature | Editor | Notes |
|---|---|---|
| Create a project | `[Done]` | |
| Open a project | `[Done]` | |
| Search projects by name | `[Done]` | |
| Delete a project | `[Done]` | Soft delete |
| Recover deleted projects | `[Done]` | Restore or export from the library |
| Clone a project | `[Done]` | Copies the latest saved state, not the history |
| Last modified date | `[Done]` | |
| Tags | `[Done]` | Edited with the project details |
| Thumbnails | `[Stub]` | Placeholder box |

## Import and export

| Feature | Editor | Notes |
|---|---|---|
| Import a V1 project | `[Done]` | Converted to V2 |
| List what a V1 import changed | `[Done]` | |
| Import a V2 file | `[Done]` | Only the current shape; nothing is upgraded before release |
| Download a V2 file | `[Done]` | Says the project's UUID, revision and save time, which are also in the file name |
| Import a file into a project | `[Done]` | Added as a new revision; asks when the file may be older or belongs to another project |
| Check cross-references | `[Missing]` | `validateProject` exists but only tests call it |
| Export to V1 *(planned)* | `[Missing]` | Best effort, with some loss |
| Export a zip with images in a folder | `[Missing]` | |

## Saving

| Feature | Editor | Notes |
|---|---|---|
| Manual save | `[Done]` | Always makes a new version |
| Auto-save, with a choice of interval | `[Done]` | |
| Save on close, and warn before losing changes | `[Done]` | |
| Save status indicator | `[Done]` | |
| Handle the same project open in two tabs | `[Done]` | One tab edits, the others are read-only and can take over |
| Say why a takeover failed | `[Done]` | |
| Say why a reader became the editor | `[Done]` | |
| Label projects open in another tab | `[Done]` | |
| Keep an unconfirmed image on takeover | `[Done]` | Still unsaved on screen; dropped if the image changes or the screen is left |
| Version history | `[Done]` | Browse and restore from the library or the editor menu, by revision number |
| Prune old data | `[Done]` | Old versions are pruned and compressed. A deleted project keeps every version for 10 days, then the 10 latest, from 21 days the latest, and is removed after 30 |

## Project settings

| Feature | Format | Editor | Notes |
|---|---|---|---|
| Project name | `[Done]` | `[Done]` | |
| Other metadata (author, description, version) | `[Done]` | `[Done]` | Saved with each revision |
| Start page and navigation | `[Done]` | `[Done]` | `config.pages` |
| Backpack tabs and width | `[Done]` | `[Done]` | `config.backpack` |
| Default style per target | `[Done]` | `[Missing]` | Default styles are only highlighted in the list |
| Default texts for new objects | `[N/A]` | `[Missing]` | |
| Project statistics | `[N/A]` | `[Missing]` | |

## Navigation

| Feature | Editor | Notes |
|---|---|---|
| Sections: content, scores, styles, images | `[Done]` | Grouped into the Content, Logic and Design menus |
| Variables, groups and words sections | `[Stub]` | Placeholder screens |
| Breadcrumbs and Back | `[Done]` | |
| Restore the open screen from the URL | `[Done]` | |
| Close a project | `[Done]` | |

## Search

| Feature | Editor | Notes |
|---|---|---|
| Project search (Ctrl+K) | `[Done]` | Every kind of item, by name, ID or text; not requirement or score line captions |
| Filter rows, choices, addons, styles, images | `[Done]` | On each list screen |
| Pick a choice for a condition | `[Done]` | |
| "Where is this used?" | `[Stub]` | "Uses" and link buttons on media |

## Object actions

| Feature | Editor | Notes |
|---|---|---|
| Reorder rows, choices and addons | `[Done]` | |
| Delete objects | `[Partial]` | **Bug:** children stay in the file, and references are not cleaned up |
| Delete scores, styles and images | `[Stub]` | **Bug:** confirms, then does nothing |
| Copy to clipboard | `[Partial]` | Objects and scores; not images or styles |
| Paste from clipboard | `[Stub]` | |
| Clipboard panel | `[Partial]` | List and remove work; pagination is fake |
| Clone | `[Stub]` | |
| Cut | `[Stub]` | |
| Move to another parent | `[Stub]` | |
| Change all IDs to titles | `[Deferred]` | The editor manages IDs automatically, so this is not needed |

## Authoring helpers

| Feature | Editor | Notes |
|---|---|---|
| Preview the project | `[Stub]` | Nothing turns it on |
| Style templates (one-click themes) | `[Missing]` | |
| Bulk image compression | `[Missing]` | |
| Symbol and alt-code palette | `[Missing]` | |

---

# Project features

## Objects and pages

| Feature | Format | Editor | Viewer | Notes |
|---|---|---|---|---|
| Rows | `[Done]` | `[Done]` | `[Missing]` | |
| Choices | `[Done]` | `[Done]` | `[Missing]` | |
| Addons with their own image | `[Done]` | `[Partial]` | `[Missing]` | Edited on their own screen; the image cannot be set |
| Buttons | `[Done]` | `[Partial]` | `[Missing]` | Listed, reordered and deleted; not created. Opening one shows a placeholder screen |
| Sub-headers in rows *(planned)* | `[Missing]` | `[Missing]` | `[Missing]` | An object with an image, title and description that cannot be picked. Worm V17 fakes them with choices that have private styles and a hidden requirement |
| Dividers in rows *(planned)* | `[Missing]` | `[Missing]` | `[Missing]` | A ruler or invisible barrier between choices, as wide as the grid. Worm V17 fakes them with tiny choices whose private styles hide the text |
| Rows cloned from another row *(planned)* | `[Missing]` | `[Missing]` | `[Missing]` | Advanced: a row is defined as another row's choices plus changes, e.g. "OC Character" is "OC Companions" with scores in CP instead of SP. The viewer computes its contents when the project loads, so edits to the source carry over |
| Several pages | `[Done]` | `[Partial]` | `[Missing]` | Create, type and place in the navbar; the page's layout and style are placeholders |
| Screens for showing several pages *(planned)* | `[Done]` | `[Missing]` | `[Missing]` | For multi-stage CYOAs |
| Sub-choices *(planned)* | `[Missing]` | `[Missing]` | `[Missing]` | See [Sub-choices](formats/v2.md#planned-features) |

## Text and headers

| Feature | Format | Editor | Viewer | Notes |
|---|---|---|---|---|
| Titles and rich body text | `[Done]` | `[Partial]` | `[Missing]` | "Add Header" does nothing, so a new row cannot get one |
| Words (`{{id}}` replaced by a phrase) | `[Done]` | `[Missing]` | `[Missing]` | |
| Live score totals in text | `[Done]` | `[Partial]` | `[Missing]` | `{{id}}` can be typed by hand |
| Words changed by conditions | `[Done]` | `[Missing]` | `[Missing]` | A switch on the word |
| Object-local words *(planned)* | `[Missing]` | `[Missing]` | `[Missing]` | Words defined on one object, each a `Switch<string>`. E.g. "gain 10 charges" reads "20 charges" when `hasNegentropy` holds |

## Groups and backpack

| Feature | Format | Editor | Viewer | Notes |
|---|---|---|---|---|
| Groups | `[Done]` | `[Missing]` | `[Missing]` | |
| Group membership of choices and rows | `[Done]` | `[Missing]` | `[Missing]` | `groups` can be attached; no form yet |
| Backpack view rows, filtered by group | `[Done]` | `[Partial]` | `[Missing]` | The row edits like any other; the view's own settings do not |
| Result rows (the same view on any page) | `[Done]` | `[Missing]` | `[Missing]` | |
| Score subtotals in a view | `[Done]` | `[Missing]` | `[Missing]` | |

## Selection and rows

| Feature | Format | Editor | Viewer | Notes |
|---|---|---|---|---|
| Pick one or more choices | `[Done]` | `[Done]` | `[Missing]` | |
| Display-only choices and info rows | `[Done]` | `[Done]` | `[Missing]` | Rows: allowed choices "None". Choices: `display-only` component |
| Multi-select with minimum and maximum | `[Done]` | `[Partial]` | `[Missing]` | `multi-select` can be attached; no form for the limits yet |
| Multi-select counted in a score | `[Done]` | `[Missing]` | `[Missing]` | `counterScoreId`. Component can be attached; no form yet |
| Limit of choices per row | `[Done]` | `[Done]` | `[Missing]` | |
| Limit that depends on conditions | `[Done]` | `[Partial]` | `[Missing]` | Shown, not editable |
| Choice that raises or lowers a row's limit | `[Done]` | `[Missing]` | `[Missing]` | `adjust-limit` can be attached; no form yet |
| Player uploads a picture | `[Done]` | `[Done]` | `[Missing]` | `image-upload` component |
| Addons chosen automatically or by the player | `[Done]` | `[Done]` | `[Missing]` | `selection-mode` |

## Effects

| Feature | Format | Editor | Viewer | Notes |
|---|---|---|---|---|
| Grant other choices | `[Done]` | `[Missing]` | `[Missing]` | Component can be attached; no form yet |
| Granted by a condition | `[Done]` | `[Missing]` | `[Missing]` | Component can be attached; no form yet |
| Exclude choices, rows or groups | `[Done]` | `[Missing]` | `[Missing]` | Component can be attached; no form yet |
| Multiply or divide a score | `[Done]` | `[Missing]` | `[Missing]` | Component can be attached; no form yet |
| Reset all picks when a choice is picked | `[Deferred]` | `[Deferred]` | `[Deferred]` | Effects only hold while their source is active; a `reset` button covers the need |

## Buttons

| Feature | Format | Editor | Viewer | Notes |
|---|---|---|---|---|
| Draw random choices, optionally weighted | `[Done]` | `[Missing]` | `[Missing]` | Per-choice `draw-weight` |
| Add a random amount to a score | `[Done]` | `[Missing]` | `[Missing]` | |
| Flip a variable | `[Done]` | `[Missing]` | `[Missing]` | |
| Reset the build | `[Done]` | `[Missing]` | `[Missing]` | |
| Disable or hide a button by condition | `[Done]` | `[Missing]` | `[Missing]` | |
| Define toggle variables | `[Done]` | `[Missing]` | `[Missing]` | |

## Scores

| Feature | Format | Editor | Viewer | Notes |
|---|---|---|---|---|
| Score types (name, unit, starting value) | `[Done]` | `[Partial]` | `[Missing]` | Edit only; none can be created |
| Starting value that depends on conditions | `[Done]` | `[Partial]` | `[Missing]` | Shown, not editable |
| Score shown only under a condition | `[Done]` | `[Done]` | `[Missing]` | |
| Gain, cost and set lines on choices | `[Done]` | `[Partial]` | `[Missing]` | Only on choices that already have scores |
| Scores on addons | `[Done]` | `[Partial]` | `[Missing]` | Only on addons that already have scores |
| Conditional score lines | `[Done]` | `[Partial]` | `[Missing]` | One condition per score; several cases are shown, not edited |
| Hidden score lines | `[Done]` | `[Missing]` | `[Missing]` | Shown, not editable |
| Text before and after a value | `[Done]` | `[Missing]` | `[Missing]` | |
| Lowest allowed total | `[Done]` | `[Missing]` | `[Missing]` | `minValue` |
| Sign shown with values | `[Done]` | `[Missing]` | `[Missing]` | `sign` |
| Score icon | `[Done]` | `[Missing]` | `[Missing]` | |

## Conditions

| Feature | Format | Editor | Viewer | Notes |
|---|---|---|---|---|
| Selected and not selected | `[Done]` | `[Done]` | `[Missing]` | |
| Nested AND and OR | `[Done]` | `[Done]` | `[Missing]` | |
| Comparing scores, pick counts and numbers | `[Done]` | `[Partial]` | `[Missing]` | Shown and removable only |
| Variable is set | `[Done]` | `[Partial]` | `[Missing]` | Shown and removable only |
| NOT and IF | `[Done]` | `[Partial]` | `[Missing]` | Shown and removable only |
| Requirement list shown to the player, with its texts | `[Done]` | `[Partial]` | `[Missing]` | New entries test picks only |
| Requirements on addons | `[Done]` | `[Partial]` | `[Missing]` | |
| Choice or addon visibility | `[Done]` | `[Partial]` | `[Missing]` | |
| Row display condition | `[Done]` | `[Done]` | `[Missing]` | Hides the row, keeps its picks |
| Row choice condition | `[Done]` | `[Done]` | `[Missing]` | Deselects its choices when it fails |
| Page display condition | `[Done]` | `[Done]` | `[Missing]` | Hides the page, keeps its picks |
| Page choice condition | `[Done]` | `[Done]` | `[Missing]` | Deselects its choices when it fails |

## Layout

| Feature | Format | Editor | Viewer | Notes |
|---|---|---|---|---|
| Choices per row and their alignment | `[Done]` | `[Done]` | `[Missing]` | New rows start with a width of 4, which the list does not offer |
| Width of a single choice | `[Done]` | `[Done]` | `[Missing]` | |
| Half-width rows | `[Done]` | `[Missing]` | `[Missing]` | A child width of 30 on the page |
| Image side (top, left, right, bottom) | `[Done]` | `[Missing]` | `[Missing]` | |
| One template and width for all choices | `[Done]` | `[Missing]` | `[Missing]` | |
| Hide choice text in a row | `[Done]` | `[Missing]` | `[Missing]` | |
| Equal choice heights | `[Done]` | `[Missing]` | `[Missing]` | A style setting |
| Single column on narrow screens | `[N/A]` | `[N/A]` | `[Missing]` | |
| Header and footer choice templates *(planned)* | `[Missing]` | `[Missing]` | `[Missing]` | |

## Styling

| Feature | Format | Editor | Viewer | Notes |
|---|---|---|---|---|
| Shared style rules | `[Done]` | `[Partial]` | `[Missing]` | Edit only; none can be created |
| Attach styles to rows and choices | `[Done]` | `[Done]` | `[Missing]` | |
| Attach styles to pages, addons, buttons, scores | `[Done]` | `[Partial]` | `[Missing]` | Addons only |
| Simple styles: background, margins, border, text, content layout | `[Done]` | `[Partial]` | `[Missing]` | Which of these appear depends on the target |
| Gradients, shadows, image styles, text alignment | `[Done]` | `[Missing]` | `[Missing]` | |
| Selected and blocked looks and filters | `[Done]` | `[Missing]` | `[Missing]` | |
| Hide blocked choices | `[Done]` | `[Missing]` | `[Missing]` | `blocked.hidden` |
| Multi-select control style | `[Done]` | `[Missing]` | `[Missing]` | |
| Score bar style | `[Done]` | `[Partial]` | `[Missing]` | Positive and negative colours, among others, have no fields |
| Advanced (Tailwind class) styles | `[Done]` | `[Stub]` | `[Missing]` | |
| CSS styles | `[Done]` | `[Stub]` | `[Missing]` | |

## Media

| Feature | Format | Editor | Viewer | Notes |
|---|---|---|---|---|
| Embedded and linked images | `[Done]` | `[Partial]` | `[Missing]` | Existing images can be replaced; none can be added |
| Title, author and source of an image | `[Done]` | `[Done]` | `[Missing]` | |
| Set the image of a row, choice or addon | `[Done]` | `[Missing]` | `[Missing]` | The overlay buttons do nothing |

---

# Player features

These belong to the viewer and are not stored in the project. All exist for V1.

| Feature | V2 viewer |
|---|---|
| Project list, remote lists and loading files | `[Missing]` |
| Saved builds | `[Missing]` |
| Build codes, with pick counts and uploaded pictures | `[Missing]` |
| Build notes | `[Missing]` |
| Backpack, full or project width | `[Missing]` |
| Backpack export as images or standalone HTML | `[Missing]` |
| Score bar | `[Missing]` |
| Search over choices | `[Missing]` |
| Download the loaded project | `[Missing]` |
| Image cache, offline use and hiding remote images | `[Missing]` |
| App update prompt and unsaved-work warning | `[Missing]` |

---

# V1 viewer gaps

| Feature | Why |
|---|---|
| Download the whole page as an image | Not needed; the backpack can be exported |
| List of IDs and names | Search covers it |
| Project statistics | Not needed |

# V1 behaviour reference

How the V1 viewer behaves where it is not obvious. V2 does not reproduce every
quirk; see [Meaning of effects](formats/v2.md#meaning-of-effects).

## Selection

- **Row limit:** picking over `allowedChoices` deselects the oldest pick.
- **`deselectChoices` rows:** choices are dropped when the row's requirements
  fail, repeated until nothing changes, so it cascades. Imports of builds behave
  the same. Legacy only did this on rows at their choice limit; not ported.
- **Incompatibility:** deselecting A also drops whatever needed A.
- **Deactivate:** runs on select only. A target may be a choice, a row's
  `resultGroupId` or a group ID.
- **Reset on select (`cleanACtivatedOnSelect`):** only the choice and what it
  activates survive. Build imports skip it.
- **Object buttons (`isButtonObject`):** only make the choice unclickable.
- **Image upload:** a file (shrunk in the browser) or a link. The choice keeps
  its cost, requirements and limits, unlike legacy, where it was never selected.
  Legacy `id/IMG#` codes still load.

## Buttons

- Random draws only take choices that could be clicked, never selected ones, so
  `onlyUnselectedChoices` is not read.
- Adding points with a button was only implemented by the legacy creator.
  Pressing again re-rolls.
- Toggle variables (`variables[]`, `buttonRandom` false) put the variable's ID in
  the activated set. Legacy's `variables[].isTrue` is never used. A V2 viewer
  should keep variables as their own state rather than as fake picks.

## Scores

- Totals are recomputed from scratch on every change:
  `round((start + gains) × multipliers ÷ dividers − costs)`. Only scores with a
  multiplier or divider are rounded.
- A multiplier may name another score. A cycle falls back to that score's
  starting value. A zero or invalid divisor is ignored.
- Legacy deselected choices whose conditional scores went stale. Recomputing
  makes that unnecessary, and porting it would be harmful: switching difficulty
  would wipe drawbacks.
- **Below zero:** an interactive pick that would take a protected score below
  zero is refused. Build imports skip the check.
- **Signs:** choices show the magnitude. With `plussOrMinusAdded`, a negative
  value shows `+`; `plussOrMinusInverted` flips that. Totals keep the real sign.
- Legacy point comparisons number their operators differently: `points` uses
  `1:> 2:>= 3:== 4:<= 5:<` (absent means `>=`), `pointCompare` uses
  `1:> 2:== 3:>=`.
- Requirement text shows `Points < 10` or `Points > Mana`; legacy omitted the
  operator.

## Display

- Blocked choices are hidden entirely when `reqFilterVisibleIsOn` resolves true
  through the choice, row and project styles. Nothing is hidden in the backpack.
- `textIsRemoved` hides only the body paragraph; title, scores, requirements and
  addons stay.
- `choicesShareTemplate` forces the image-top template and the row's width.
- Rows with images on the side switch to one column below 1000px. Half-width
  rows pair up above 1200px.
- Backpack buckets use a choice's first group only. Choices in the backpack keep
  their unselected style.
- A word's `wordChangeDeselect` is unused: phrases follow the current selection.
