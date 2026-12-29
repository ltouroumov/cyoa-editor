# Data Formats

ICC Neo works with two data formats. This document describes their structure and usage.

## Format Overview

| Format                    | Used By | Purpose                                |
| ------------------------- | ------- | -------------------------------------- |
| [**V1**](./formats/v1.md) | Viewer  | MeanDelay iCYOA compatibility          |
| [**V2**](./formats/v2.md) | Editor  | Internal editor format (not finalized) |

## Format Detection

When a file is imported in the editor:

1. A file whose `$schema` names V2 is validated as V2, after upgrading an older
   `formatVersion`.
2. Otherwise it is validated as V1 and converted.
3. Anything else is refused with an `ImportError`.

The viewer only reads V1.

## V1 to V2 Conversion

The converters are in `app/lib/import/v1/`. V1 IDs are kept. An ID used by two
entities is renamed on one of them, its references updated.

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

### Backpack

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
  `requirements.display`.

A V1 project without backpack rows gets an empty backpack page, as it has today.

### Conditional scores

These are folded into one switch when one score's condition is
exactly the inverse of its siblings' and all share a point type. If two siblings
could both apply, the import warns: V1 adds them, V2 takes the first. Anything
less clear-cut stays as separate entries.

## Import warnings

The editor lists what could not be carried over as it was.

| Code | Meaning |
|---|---|
| `id-renamed` | An ID was used twice, and one user of it has a new one |
| `missing-reference` | Something named does not exist, and that part was dropped |
| `lasting-exclusion` | A one-time "deactivate" is now a lasting, one-sided exclusion |
| `reset-dropped` | A choice no longer clears every other choice when picked |
| `word-order` | Several choices change one word, and their order now decides |
| `score-overlap` | Conditional scores that V1 added now apply one at a time |
| `inert-button` | A button that does nothing as set up was left out |
| `backpack-duplicate` | A choice is now listed in several backpack rows |
| `backpack-choices` | A backpack row's own choices, never shown, were left out |
| `backpack-condition` | A backpack row's requirements, ignored by V1, now apply |
| `result-row-choices` | A result row's own choices are now ordinary choices |
| `addon-labels` | Text on an addon's requirements was left out |
