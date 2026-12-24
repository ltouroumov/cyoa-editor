# Code layout cleanup

## Intent

The code has grown organically. Viewer logic is spread over
`composables/viewer`, `composables/store` and loose files in `composables`,
while large stores and components hold logic that could be plain functions.

The goal is a layout where it is obvious where code lives and which side it
belongs to, so that work on the Neo (V2) editor can go ahead without risk of
breaking the legacy (V1) viewer.

Longer term, V1 will only be supported by the import pipeline and the viewer
will run on V2. This work does not prepare for that switch.

## Goals

- All support code lives in `app/lib`, grouped into files by topic.
- Composables and stores are thin wrappers: they hold reactive state, connect
  it to Vue, Pinia and Nuxt, and call `lib` functions.
- Viewer (V1) and editor (V2) code stay clearly separated.
- Components are tidied: logic moves out, and files are grouped by feature.

## Non-goals and anti-goals

- No change in behaviour, in the UI, or in stored data.
- No migration of the viewer to V2, and no abstraction shared by V1 and V2.
- No bug fixes mixed into the moves (see "Found along the way").
- No lint rule to enforce the separation; `CLAUDE.md` states it.
- No cleanup of the existing lint warnings and errors.

## Constraints

- Pinia store ids, the `viewer-settings` persisted key and the Dexie database
  name, versions and table names stay as they are.
- Values computed once and shared today (point totals, lookup maps) stay
  computed once, so the recent viewer performance fixes hold.
- Component file names stay the same when they move. Components are registered
  without a path prefix, so the name comes from the file name.
- `lib` is not auto-imported by Nuxt. Every use is an explicit import.

## Approaches

1. **`lib` split by side** (chosen). `app/lib/{viewer,editor,import,shared}`,
   thin `composables/{viewer,editor}`, components stay where they are. Mostly
   moves and splits, within the usual Nuxt layout. One feature still spans
   three top-level folders.
2. **One folder per side.** `app/{viewer,editor,shared}`, each with its own
   `lib`, `composables` and `components`. Clearest boundary and the easiest
   later removal of V1, but it needs Nuxt configuration and changes nearly
   every import.

Option 1 was chosen for much less churn. It can still become option 2 later.

## Layout

File names inside `lib` are the builder's call; the split between folders is
not.

```
app/
  lib/
    types/v1, types/v2
    viewer/     conditions, points, selection, backpack, builds,
                export, import code, search, image cache, project library,
                layout and sizes, style generation, web workers
    editor/     defaults, constants, object tree (add, remove, move),
                clipboard, URL hash, screen stack
    import/     format detection, V1 to V2 conversion, both schemas
    shared/     database class and table types, URL, buffer and file
                helpers, debounce, sleep
  composables/
    viewer/     useViewerProjectStore, useViewerStore, useSettingStore
                and the other viewer composables
    editor/     useProjectStore (V2), useEditorStore and the other editor
                composables
    shared/     useDexie, useLiveQuery
  components/   viewer/, editor/, utils/ as now
```

`composables/project`, `composables/store` and the loose files at the top of
`composables` go away.

## What goes in `lib`

Code in `lib` is plain TypeScript: no `ref`, `computed`, Pinia or Nuxt
composables. It takes what it needs as arguments and returns a result. Browser
APIs (OPFS, canvas, `crypto`, downloads) are allowed.

A composable keeps: reactive state, lifecycle hooks, toasts and dialogs, and
the calls into `lib`.

The main extractions:

| Today | Logic that moves to `lib` |
|---|---|
| `store/project.ts` (542 lines) | `setSelected` and increment/decrement rules; project file parsing and hashing |
| `viewer/usePoints.ts` | Score totals for a selection |
| `viewer/useViewerLibrary.ts` (635 lines) | List merging and sorting, OPFS project files, cache state updates, fetching the project lists |
| `viewer/useBackpack.ts`, `useBackpackExport.ts`, `useBackpackImport.ts` | Row grouping; text, code and Markdown output; code parsing |
| `viewer/useBuildLibrary.ts`, `components/viewer/utils/build.ts` | Saved-build contents, backup format, merge on import |
| `viewer/useBackpackRender.ts` | SVG and canvas rendering (mounting the Vue component stays in the composable) |
| Editor composables | Object tree edits, hash parsing, choice search filter |

The selection rules currently call `usePoints()` from inside the store. In
`lib` they call the points function directly and receive the project lookups
as arguments.

Files that are already plain functions (`conditions`, `pointMutators`,
`belowZero`, `rowLayout`, the style engine and so on) move with their tests.
The search worker uses Vue `computed` for its lookups; those become plain maps.
The cache worker moves as it is and is not split.

## Rename

The V1 store `useProjectStore` becomes `useViewerProjectStore`, and
`useProjectRefs` becomes `useViewerProjectRefs`. Its Pinia id stays `project`.

## Components

- Move logic out of the larger components: `ViewProjectObj` (classes,
  background colour, control visibility), `CacheDialog` (image counts and
  selection statistics), `ProjectMenu` (filtering), `BuildCard` (project
  match and build code), `ViewDetails` (addon states).
- Regroup `components/viewer/utils`, which mixes backpack, settings and row
  pieces, into folders by feature.
- Move the logic files that sit under `components/editor` (`useScreenDispatch`,
  `useActionsDispatch`, `useAddConditionModal`, `useModalClient`) to
  `composables/editor`, and `buildStackFromObjectId` to `lib/editor`.
- Do not redesign markup or styles. Editor components otherwise stay as they
  are.

## Rules to add to CLAUDE.md

- Logic goes in `app/lib`; composables and stores only wrap it.
- Viewer code (`lib/viewer`, `composables/viewer`, `components/viewer`) and
  editor code (the `editor` counterparts) never import from each other.
- `lib/shared` imports from neither side.
- `lib/types` may be imported by anyone, including the database table types in
  `lib/shared`. Types that live in stores today (such as `Selections`) move
  there so that `lib` never imports from `composables`.
- `lib/import` is the only place that knows both V1 and V2.

`CLAUDE.md` also describes the current layout, and says `useProjectStore` is
used by both viewer and editor, which is not true. Both get corrected, as do
the paths in `docs/`.

## `conditions.ref.js`

This is reference code copied from the legacy ICYOA viewer/editor. It moves to
`docs/reference/`, with a short header saying where it came from, and that
folder is added to the ESLint ignores.

## Stages

Each stage leaves the app working and is committed on its own.

1. Move `conditions.ref.js` and add the `CLAUDE.md` rules.
2. Move types and already-plain code into `lib`. Imports only.
3. Move stores and composables into `composables/{viewer,editor,shared}` and
   rename the V1 store.
4. Extract the selection rules and points.
5. Extract backpack, export, import code and builds.
6. Extract the project library and cache logic.
7. Tidy viewer components.
8. Tidy editor composables and logic files.
9. Update the docs.

## Testing

- Before moving logic out of a store, composable or component, write tests
  that record what it does now, where none exist. The selection rules in the
  store and the backpack, export and import code have none.
- After each stage: `yarn test` and `yarn check` pass, `yarn lint` reports
  nothing new (baseline today: 3 errors, 40 warnings), and `yarn build`
  succeeds.
- Code that needs a browser (workers, OPFS, image export) is checked by hand
  in the running app: load a project, make choices, search, open the backpack
  and export it, save and load a build, cache a project, then import and edit
  a project in the editor.

## Found along the way

Noticed while reading, not run, and left unchanged by this work:

- `useProjectWriter.addChild` appends to a temporary array when the parent has
  no children yet and never stores it, so the first child of a parent looks
  like it would be lost.
- `setSelected` computes `removedIds` with a filter that is always false. It
  only fed a toast that is commented out, so it can be dropped during stage 4.
