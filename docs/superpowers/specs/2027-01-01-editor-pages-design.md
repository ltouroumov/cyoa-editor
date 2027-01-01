# Editor Pages screen design

## Intent

Let an author lay a project out over several pages: a navbar with sub-levels,
special pages, and a backpack with tabs. The motivating case is Worm V17 (286
rows on one page), where some content, such as the Object of Power upgrades,
takes about four levels of nested buttons to reach:

```
Home              Meta + Difficulty
Character         the character builder
Perks
Drawbacks
Scenario          scenario selector
Setting           Alt Earth, modifiers, location
Powers
  ├ Powers Origin
  ├ Shard Powers
  ├ Shardless Powers
  └ Entity Clusters
Items & Skills
```

**Goals:** edit that structure on the Pages screen, and store it in V2.

**Not goals:**

- Moving rows between pages. It gets its own design; until then an existing
  project cannot be split.
- Showing the navbar to a player. No runtime plays V2.
- Sub-choices, which will be what uses special pages.
- Editing what a backpack row lists (groups, subtotals, hiding when empty).
- Page layout and page styles, which stay placeholders.

## Approaches

Screen layout:

| | Layout | Trade-off |
|---|---|---|
| **A (chosen)** | One screen: Navigation, Special pages, Backpack | Everything visible, each page listed once, fits narrow windows; a long navbar pushes the rest down |
| B | The same three parts as tabs | More height each; the others are hidden |
| C | All pages on the left, navbar and backpack on the right | Clear split between pages and placement; pages appear twice, cramped when narrow |

A page's type:

| | How | Trade-off |
|---|---|---|
| A | Worked out from where the page is used | Nothing to set; unplacing a page silently changes its type |
| B | Chosen when the page is created | No accidents; cannot be changed |
| **C (chosen)** | A field on the page, changed with a `<select>` | Explicit and changeable; needs rules for pages in use |

## Format

`formatVersion` stays `2`.

```ts
type PageType = 'main' | 'special' | 'backpack';

interface PageObject {
  // as today, plus
  pageType: PageType;
}

interface NavigationEntry {
  id: string;
  label?: string;              // absent: the page's name
  page?: string;               // absent: a heading, which only opens its menu
  children?: NavigationEntry[]; // any depth
}

interface ProjectConfig {
  pages: {
    start: string;             // was `main`
    navigation: NavigationEntry[]; // replaces `tabs`
  };
  backpack: {
    tabs: { page: string; label?: string }[]; // replaces `page`
    width?: number;
  };
}
```

- An entry may have a page, children, or both.
- Navigation entries and the start page point to Main pages; backpack tabs
  point to Backpack pages.
- A page is used at most once in the navigation, and at most once as a tab.
- There is always at least one backpack tab.
- A runtime shows no navbar for a single entry without children, and no tab bar
  for a single tab.

`validateProject` reports breaks of these rules as errors. An entry with neither
page nor children is allowed, as a heading still being filled.

### Upgrading

Applied wherever old data is read (files, stored versions, the clipboard), and
safe to apply twice. `upgradeProject` returns early today when `formatVersion`
is set, so these steps must recognise the old shape instead.

| Old | New |
|---|---|
| The page in `backpack.page` | `pageType: 'backpack'`, and the only tab |
| Every other page | `pageType: 'main'` |
| `pages.main` | `pages.start` |
| `pages.tabs`, if set | One entry each, in order |
| Main pages not in `tabs` | One entry each, appended in `@root` order |

New projects and V1 imports produce the same shape: the Default page is the
start page and the only entry.

## Pages screen

```
Navigation                              [+ Page] [+ Heading]
  ⠿ ★ Home        Meta + Difficulty                       ⋯
  ⠿   Character                                           ⋯
  ⠿ ▾ Powers      heading                                 ⋯
  ⠿     Powers Origin                                     ⋯
      Not in navigation: Old draft            [Add to navbar]

Special pages                                     [+ Page]
  Object of Power upgrades                                ⋯

Backpack                           width [1200]    [+ Tab]
  ⠿ Summary                                               ⋯
```

- These section buttons replace the "New Page" action in the menu bar.
- Clicking an entry or page opens that page. A heading does not open anything.
- Drag to reorder and nest entries; drag to reorder tabs. PrimeVue's `Tree`
  supports this, so no new dependency.
- **+ Page** creates a page of the section's type; under Navigation it also adds
  an entry at the end.
- **+ Heading** asks for a label.
- **+ Tab** creates a Backpack page holding one unfiltered backpack view row, as
  the default backpack page does, so that it lists something. A Backpack page
  not in any tab is listed under the tabs with **Add as tab**.
- An entry's menu offers: rename label, set or change page, remove page, remove
  from navbar, set as start page. Page pickers list only unused pages of the
  fitting type. Removing an entry moves its children up a level.
- Removing from the navbar or the tabs keeps the page.
- An entry losing its page keeps the page's name as its label, so that a heading
  is never blank.
- The start page is marked ★ wherever it is listed, and can also be set from a
  Main page's menu, as it need not be in the navbar.
- The width field is empty for the default width.
- Everything is disabled in a read-only tab.

## Page screen

A **Type** `<select>` beside the name: Main, Special, Backpack.

A page is *in use* when it is in the navigation, a backpack tab or the start
page. While in use, its type is locked and it cannot be deleted, and the screen
says where it is used. This replaces the rule that only the backpack page cannot
be deleted (`canDelete`).

Changing a type changes nothing else: the page's rows stay as they are.

## Known limits

- Deleting a page leaves its rows in the file (an existing bug with all objects).
- Special pages can be made and edited, but nothing links to them yet.

## Done when

- The V17 structure above can be built on the screen, and survives a reload,
  download and import.
- An older project and a V1 import open with the shape described in Upgrading.
- Tests cover the upgrade, the validation rules and the navigation edits;
  `yarn test`, `yarn lint` and `yarn check` add no failures.
- `docs/formats/v2.md` and `docs/v2-features.md` match the result.

## Decided by Claude, check these

- `formatVersion` stays `2`, as the format is not final. The catch: an older
  copy of the editor rejects a newer file as "Invalid Schema" instead of asking
  you to update.
- The renames `main` → `start` (so it does not read as the Main type) and the
  field name `pageType`.
- Every existing main page goes into the navigation on upgrade.
- A page in use cannot be deleted.
- A new backpack tab starts with a view row.
- Removing an entry keeps its children, one level up.

## Left to the builder

Component breakdown, where the navigation edit logic lives (within the `lib`
rules), and how entries are converted to and from `Tree` nodes.
