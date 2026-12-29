# V2 (NEO) format: V1 feature coverage

Status: implemented · 2026-12-29

Items marked **[call]** were not discussed. They are the author's decisions and
are open to correction.

## Intent

V2 becomes the project's main format: the editor writes it and, later, the
viewer plays it. It must express everything a V1 image CYOA can do, keep room
for the planned features, and stay cleaner than V1.

**Goals**

- Every in-scope row of `docs/feature-parity.md` can be expressed in V2.
- V1 import maps to the closest V2 equivalent and warns when behaviour changes.
- Entities are addressed by ID. Behaviour is added through components.
- Influence between objects is symmetric: it holds while its source is active,
  and ends with it.

**Non-goals (each is a later project)**

- Editor screens for the new features, beyond keeping existing screens working.
- The viewer playing V2.
- Export to V1. It will be best effort, with some loss, like .docx to .odt.
- Sub-choices. The shape is sketched at the end.

**Anti-goals**

- Standard (text-adventure) CYOA mode. It is not a NEO feature, now or later.
- Reproducing V1 quirks exactly, or adding a "legacy mode" to the format.
- Losing V1 data silently on import.

## Approaches considered

How one object's influence on another is stored:

1. **On the source, as a component.** Fits the component system and survives
   copy and paste. "Why is B granted?" needs a reverse index.
2. **On the target, as a condition.** B explains itself, but "A grants five
   things" is spread over five objects.
3. **A project-wide rules table.** Uniform, but behaviour no longer lives on
   objects, and copy and delete have to track rules.

**Chosen: 1 and 2 together**, with one component per effect and no wrapper.
Reverse indexes are computed at load, as `parents` is today. Where several
options compete (words, scores), the target holds an ordered list of cases.

## Shared building blocks

### Conditions

`ConditionTerm` remains a single yes/no test. It gains four terms:

```ts
type ValueRef = number | { score: string } | { count: string };
type CompareOp = '>' | '>=' | '==' | '!=' | '<=' | '<';

type CompareCondition = { compare: [ValueRef, CompareOp, ValueRef] };
type IsSetCondition = { isSet: string };       // toggle variable
type NotCondition = { not: ConditionTerm };
type IfCondition = {
  if: ConditionTerm;
  then: ConditionTerm;
  else?: ConditionTerm;                        // absent: true
};
```

- `count` takes a choice, row or group ID. For a row or group it is the sum of
  the pick counts of its active choices.
- `if` carries V1's nested conditions over as written. When V1's inner condition
  X fails, the outer check Y is skipped, so it means `X ? Y : true`. Both
  `docs/reference/legacy-icyoa-conditions.js` and the viewer's `conditions.ts`
  (`ALT(…, ALWAYS)`) do this. `X ? Y : false` would just be `allOf: [X, Y]`.
- In a requirement entry, the same guard is the existing `activeWhen`.

`ObjectCondition` stays separate: it is one entry in the list of requirements
shown to the player. `objectIds` becomes `terms`, so an entry can also test
values: **[call]**

```ts
type RequirementTerm =
  | IsSelectedCondition | IsSetCondition | CompareCondition;

type ObjectCondition = {
  // id, type, mode, activeWhen, hidden, beforeText, afterText, termText: as today
  terms: RequirementTerm[];
};
```

| type / mode | Meaning |
|---|---|
| required / all | every term holds |
| required / any | at least one term holds |
| incompatible / any | blocked when at least one term holds |
| incompatible / all | blocked only when every term holds |

### Switch

```ts
type Case<T> = { id: string; when: ConditionTerm; value: T };
type Switch<T> = T | { default: T; cases: Case<T>[] };
```

The first matching case wins, otherwise the default applies. `T` must never be
an object with a `default` key, so that the two forms can be told apart.

Because a plain value is valid, any field can become a `Switch` later without
migrating projects. Only the fields listed below are switches now. **[call]**

## Content

`content` gains three dictionaries next to `objects`, `children` and `scores`:

```ts
groups: Record<string, { id: string; name: string }>;
variables: Record<string, { id: string; name: string; default: boolean }>;
words: Record<string, { id: string; name: string; value: Switch<string> }>;
```

- IDs are unique across the whole project, not per dictionary. References such
  as `excludes.targets` accept several kinds of entity. **[call]**
- Text refers to words and live score totals as `{{id}}`. Unknown IDs are left
  as written. Phrases may contain references; a loop stops at the repeated ID.
  **[call]** V1 replaces any matching piece of text, which can hit ordinary
  words by accident.

### Scores

```ts
interface ScoreLine {
  scoreId: string;
  type: ScoreType;          // gain | cost | set
  value: number;
  beforeText?: string;
  afterText?: string;
}

interface ObjectScore {
  id: string;
  line: Switch<ScoreLine | null>;   // null: no score
  hidden?: boolean;
}
```

`ObjectScore.activeWhen` is removed: a conditional score has `default: null`
and one case.

`ProjectScore` keeps `id`, `title`, `unit` and `activeWhen`, and changes to:

```ts
defaultValue: Switch<number>;
beforeText?: string;
minValue?: number;                       // picks that would go below are refused
sign?: 'natural' | 'inverted';           // absent: magnitude only
styles?: string[];                       // target: score
icon?: { imageId: string; width?: string; height?: string;
         placement: 'start' | 'end' | 'beforeValue' | 'afterValue' };
```

Totals keep the viewer's formula:
`round((start + gains) × multipliers ÷ dividers − costs)`, rounding only scores
that have a multiplier or divider. Lines scale with the pick count.

- `set` replaces start and gains; costs still apply. If several apply, the last
  in project order wins. **[call]**
- To avoid circular totals, a score comparison inside a score line or a score's
  `activeWhen` sees starting values, as the viewer does today. A `defaultValue`
  case may not compare scores at all. **[call]**

## Objects

### Pages and the backpack

The backpack is an ordinary page under `@root`, named by
`config.backpack: { page: string; width?: number }`. It is never shown as a tab.
`BackpackRow` is removed. Its rows are ordinary rows with a `backpack-view`
component, which lists active choices by reference; they are not its children.

```ts
interface BackpackViewComponent {
  type: 'backpack-view';
  groupIds?: string[];      // choices in any of these groups
  ungrouped?: boolean;      // choices in no group
  showRowTitles?: boolean;  // the title of each choice's own row
  showScores?: boolean;     // subtotal of the listed choices
  hideWhenEmpty?: boolean;
}
```

- With neither `groupIds` nor `ungrouped`, every active choice is listed. With
  both, a choice matching either is listed.
- Choices are listed in project order. They take their width and inherited
  styles from the view row, not from their own row.
- A `backpack-view` row works on any page, which is what a V1 result row is.
- A new project starts with a backpack page holding one unfiltered view row.
  **[call]**

### Rows

```ts
type RowRequirements = {
  display?: ConditionTerm;     // hides the row, keeps its picks
  choices?: ConditionTerm;     // when false, its choices are deselected
  allowedChoices?: Switch<boolean | number>;
};
```

`allowedChoices`: `true` or absent is unlimited, `false` allows no picks, and a
number sets the bound.

- Granted choices do not count towards the limit.
- `false` also blocks multi-select choices. A number exempts them, as in V1.
- `adjust-limit` only affects numbers. The result cannot go below 0, and 0
  allows no picks. (V1 treats 0 as unlimited.)
- A viewer shows choices under `false` as plain content, not as blocked.

Rows gain `components`, holding `backpack-view` and `groups`.

`RowLayoutProps.itemAlign` gains `space-around` and `space-between`, and the
layout gains `uniformItems` (one template and width for all choices) and
`hideItemText`. Half-width rows use the existing child layout, `width: 30`.
`header.layout` becomes `'top' | 'left' | 'right' | 'bottom'`, the image's side.
**[call]**

### Buttons

`ObjectType.button` (ID prefix `b`) is a child of a row, alongside choices. It
has `name`, `styles`, `header` and `components`, like a choice.

It has exactly one action component, and may also have `visibility` and
`requirements`. An unmet requirement disables it.

| Action | Fields | Effect |
|---|---|---|
| `draw` | `count`, `weighted?`, `rows?` | Picks random available, unselected choices. `rows` defaults to its own row |
| `roll-score` | `scoreId`, `min`, `max` | Adds a random amount to a score; pressing again re-rolls |
| `toggle` | `variableId` | Flips a variable |
| `reset` | none | Clears all picks, variables and rolls |

### Components

`components` stays keyed by type, so an object has at most one of each.

| Component | On | Fields |
|---|---|---|
| `price` (scores) | choice, addon | `scores` |
| `requirements` | choice, addon, button | as today |
| `visibility` | choice, addon, button | as today |
| `multi-select` | choice | `minAmount?`, `maxAmount?`, `counterScoreId?` |
| `display-only` | choice | none; the player cannot pick it, but it can be granted |
| `image-upload` | choice | none; the player attaches a picture |
| `draw-weight` | choice | `weight` (default 100) |
| `groups` | choice, row | `groupIds`; on a row it covers all its choices |
| `grants` | choice | `targets`: choice IDs |
| `granted` | choice | `when` |
| `excludes` | choice | `targets`: choice, row or group IDs |
| `adjust-limit` | choice | `limits: { rowId, add }[]`, times the pick count |
| `multiply-score` | choice | `factors: { scoreId, op: 'multiply' \| 'divide', by: number \| { score } }[]` |
| `backpack-view` | row | see "Pages and the backpack" |

With `counterScoreId`, picks are added to that score, and the minimum and
maximum apply to its total. An absent `maxAmount` means no limit.

The target-side forms are `granted` for grants, an `incompatible` requirement
for exclusions, and switches on `allowedChoices` and `defaultValue`.

## Meaning of effects

The format's meaning, for whichever runtime implements it:

- The stored build is the player's picks (ID to count), variables, rolled
  amounts and uploaded pictures. **Active** choices are picks plus grants.
- A grant is worked out from the active choices, never stored as a pick. A pick
  of the same choice therefore survives losing the grant. Grants chain.
- A granted choice behaves like a picked one, including costs and effects. It
  is not granted if its own requirements fail. **[call]**
- An exclusion beats a grant.
- An exclusion never applies to its own source, even when the source belongs to
  a group or row it excludes.
- Picks that become excluded or unmet are removed, and do not come back.
- Picking a choice first drops whatever it excludes. The pick is refused only
  if something still active excludes it. Two choices that exclude each other
  therefore swap, which is how many V1 projects use "deactivate". **[call]**

## Styles

`StyleTarget` gains `addon`, `button`, `score` and `scoreBar`. The page styles'
target is corrected from `row` to `page`.

A style attached to an object applies to that object if the target matches its
type, and otherwise to everything of the target type inside it. A
`target: choice` style on a row therefore styles all its choices, which is where
a V1 row's private choice styling goes. No extra property is needed.

Cascade per field, later wins: project default, page, row, choice, addon or
button, following `styles`.

The `score` target styles a score's label on choices: text, with separate
overrides for gains and costs. It follows the same cascade, and
`ProjectScore.styles` is applied last, as V1's point type colours are. V1's
per-choice score text settings become `score` styles attached to that choice.

`SimpleStyle` gains what V1 can express and it cannot:

| Addition | Fields |
|---|---|
| Text | `align`; a slot for multi-select text |
| Background | `gradient` |
| Border | an image border; `overflow` |
| Shadow | `x`, `y`, `blur`, `color` |
| Image | `width`, `margins`, `fit`, `height` |
| Choice states | `selected` and `blocked`, each with `background` and `filters` |
| Filters | blur, brightness, contrast, grayscale, hue, invert, opacity, saturate, sepia |
| Blocked choices | `blocked.hidden` |
| Score | text, plus `gain` and `cost` overrides |
| Row contents | `equalHeight` |
| Score bar | text, background, margins, padding, positive and negative colours |

Advanced and CSS styles only gain the new targets.

## Schema, validation and saved projects

- `V2ProjectSchema` describes the full shape in Zod, checked against the types
  with `z.toZod` like the V1 schema.
- `validateProject(project)` in `app/lib/import` reports what a schema cannot:
  dangling references, duplicate IDs, a button without exactly one action, and
  score comparisons in `defaultValue`.
- `Project` gains `formatVersion: 2`. Projects without it, both saved in the
  browser and exported, are upgraded when read: `objectIds` to `terms`, scores
  to `line`, `allowedChoices: 0` to absent, `backpack.rows` (an unused stub) to
  the default backpack page, and the new dictionaries added empty. **[call]** Without this, existing editor
  projects would stop opening.

## V1 import

`importProject` returns `{ project, data, warnings }`:

```ts
type ImportWarning = { code: string; objectId?: string; message: string };
```

After an import with warnings, the editor shows them in a plain list. V1 IDs are
kept. An ID used by two entities is renamed on one of them, its references
updated, with a warning.

| V1 | V2 | Warn |
|---|---|---|
| `allowedChoices` 0 / n | absent / n | |
| `isInfoRow` | `allowedChoices: false` | |
| row `requireds` | `requirements.display` | |
| `deselectChoices` | the same condition also in `requirements.choices` | |
| `isResultRow` | `backpack-view`, see below | |
| `backpack[]`, `backPackWidth` | the backpack page, see below | see below |
| `groups`, `resultGroupId` | `content.groups` and `groups` components | |
| `isButtonRow` | a button as the row's first child | if its settings do nothing in V1 |
| `onlyIfNoChoices` | requirement: `count` of the row `== 0` | |
| permanent toggle | requirement: variable not set | |
| `activateThisChoice` | `grants` | if a target does not exist |
| `deactivateThisChoice` | `excludes` | yes, unless mutual: the exclusion now lasts |
| `cleanACtivatedOnSelect` | dropped | yes |
| `addToAllowChoice` | `adjust-limit` | |
| multiply / divide | `multiply-score` | |
| `multipleScoreId` counter | `counterScoreId`, by the rule in `counter.ts` | |
| `isNotSelectable`, `isButtonObject` | `display-only` | |
| `isImageUpload`, `randomWeight` | `image-upload`, `draw-weight` | |
| words | `content.words`; tokens in text become `{{id}}` | |
| `wordChangeSelect` | a case on the word | if several choices change one word |
| point type `activatedId` | `activeWhen` | |
| `belowZeroNotAllowed` | `minValue: 0` | |
| `positiveColor`, `negativeColor` | a `score` style with `gain` and `cost` colours | |
| addon `requireds`, `image` | `visibility`, `header.image` | |
| `imageSourceTooltip` | image `metadata.source` | |
| `points`, `pointCompare` | `compare` | |

### Backpack conversion

1. Create the page `@backpack` under `@root` and point `config.backpack.page` to
   it. `backPackWidth` becomes `config.backpack.width`.
2. Convert each `backpack[]` row with the ordinary row converter (header, image,
   layout, private styles) and add it to the page, in order.
3. Create a group for every `resultGroupId` that `groups[]` does not declare.
4. Give each row its `backpack-view`. The two V1 row kinds differ:

| | Backpack row | Result row |
|---|---|---|
| Group set | `groupIds: [id]` | `groupIds: [id]` |
| Group empty | `ungrouped: true` | no filter: everything |
| `showScores` | true | false |
| `hideWhenEmpty` | true | false |
| `showRowTitles` | false | `resultShowRowTitle` |

The import warns when:

- A choice would now be listed in several backpack rows. V1 uses only its first
  group, or its row's group if it has none; V2 uses all of them.
- A backpack row contains choices of its own. The viewer never shows them, so
  they are dropped.
- A backpack row has `requireds`. The viewer ignores them; V2 applies them as
  `requirements.display`. **[call]**

A V1 project without backpack rows gets an empty backpack page, as it has today.

### Conditional scores

These are folded into one switch when one score's condition is
exactly the inverse of its siblings' and all share a point type. If two siblings
could both apply, the import warns: V1 adds them, V2 takes the first. Anything
less clear-cut stays as separate entries.

### Import bugs to fix along the way

- `allowedChoices: 0` is copied as 0.
- Nested conditions become `X and Y` instead of `X ? Y : true`.
- Incompatible entries: V1 `id` means "blocked by any" and V1 `or` means
  "blocked only by all". Today's importer has `any` and `all` swapped.
- Point conditions, multi-select settings, addon images and addon conditions
  are lost.
- An ID in a condition that names a variable must become `isSet`.

## Code affected

- `app/lib/types/v2/`: the types above.
- `app/lib/import/`: importer, schema, validation, upgrade. The V1 converter is
  one large function and will be split by entity.
- `app/lib/editor/`, `useProjectStore`: defaults, new dictionaries, button type.
- Editor score, requirement, row and condition forms: adapted to the new shapes.
  Where a form cannot edit a value yet (such as a switch with several cases), it
  shows it read-only and leaves the data untouched.
- `docs/formats/v2.md`, `docs/data-formats.md`, and `docs/feature-parity.md`,
  where Standard mode changes from Deferred to not applicable.

## Testing

- Unit tests per converter, including every bug listed above.
- All six `docs/samples/*.json` import, pass the schema and validation, and
  produce the expected warnings.
- Projects in today's V2 shape upgrade and pass the schema.

## Room for planned features

- **Sub-choices**, a component on a choice or addon. Not in the schema yet:

  ```ts
  'sub-choices': {
    sources: string[];            // page or row IDs, by reference
    allowedChoices?: boolean | number;
    budgets?: { scoreId: string; total?: number; perChoice?: number }[];
  }
  ```

  Scores without a budget draw from the root pool. "100pt of sub-powers" is a
  `total`; "5 powers of at most 20pt" is `allowedChoices: 5` with `perChoice`.
  That project must decide how picks are stored per owner, since two powers may
  offer the same sub-power.
- **Alternate scores and complex conditions** are covered by this design.
- **Dynamic text** is covered by words, whose phrases may be whole paragraphs.
- **Multiple screens** use the existing pages and `config.pages`.
- **More choice templates** extend `header.layout`.

## Left to the builder

File layout, function names, warning wording, and the exact nesting of the style
fields, as long as every V1 style setting listed in
`app/lib/types/v1/styles.ts` has a destination.
