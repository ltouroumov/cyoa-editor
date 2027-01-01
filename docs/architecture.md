# Architecture Overview

This document describes the architecture and codebase structure of ICC Neo (Interactive CYOA Creator Neo).

## Application Modes

ICC Neo has two distinct modes:

1. **Viewer** (working): Browse and interact with CYOA projects
   - Reads **V1 format** for MeanDelay iCYOA compatibility
   - Primary focus of active development

2. **Editor** (prototype): Create and edit CYOA projects
   - Uses **V2 format** internally (not yet finalized)
   - Converts V1 to V2 on import

## Tech Stack

| Layer           | Technology                            |
| --------------- | ------------------------------------- |
| Framework       | Nuxt 4 (SPA mode, `ssr: false`)       |
| Language        | TypeScript (strict mode)              |
| UI Library      | PrimeVue 4 with "Gold Morning" preset |
| CSS             | TailwindCSS v4                        |
| State           | Pinia with persistence                |
| Database        | Dexie (IndexedDB wrapper)             |
| Icons           | Iconify (carbon, solar collections)   |
| Package Manager | Yarn 4 (Berry)                        |

## Directory Structure

```bash
cyoa-editor/
├── app/                          # Application source code
│   ├── components/               # Vue components
│   │   ├── viewer/               # Viewer mode components
│   │   ├── editor/               # Editor mode components
│   │   └── utils/                # Shared utility components
│   ├── lib/                      # Plain TypeScript logic
│   │   ├── viewer/               # Viewer logic (selection, points, library, ...)
│   │   ├── editor/               # Editor logic (object tree, routing, ...)
│   │   ├── import/               # V1 schema and V1 → V2 conversion
│   │   ├── shared/               # Database tables, utilities
│   │   └── types/                # v1/, v2/, viewer/, editor/
│   ├── composables/              # Stores and composables wrapping lib
│   │   ├── viewer/               # Viewer stores and composables
│   │   ├── editor/               # Editor stores and composables
│   │   └── shared/               # Dexie access
│   ├── pages/                    # Route pages
│   │   ├── index.vue             # Viewer (home page)
│   │   ├── editor.vue            # Editor page
│   │   └── debug.vue             # Debug utilities
│   └── assets/                   # CSS and static assets
├── public/                       # Static files
│   ├── config/viewer/            # Viewer configuration
│   │   ├── projects.json         # Project list
│   │   └── backgrounds.json      # Loading backgrounds
│   └── bgs/                      # Background images
├── prime/                        # PrimeVue theme customization
└── docs/                         # Documentation
```

## State Management

### Pinia Stores

| Store                   | File                              | Purpose                        |
| ----------------------- | --------------------------------- | ------------------------------ |
| `useViewerProjectStore` | `viewer/useViewerProjectStore.ts` | Loaded V1 project, selections  |
| `useViewerStore`        | `viewer/useViewerStore.ts`        | Viewer UI state, modals        |
| `useSettingStore`       | `viewer/useSettingStore.ts`       | User preferences               |
| `useProjectStore`       | `editor/useProjectStore.ts`       | V2 project being edited        |
| `useEditorStore`        | `editor/useEditorStore.ts`        | Editor mode state              |

Paths are relative to `app/composables/`.

### Code layout rules

- Logic goes in `app/lib`; composables and stores only wrap it.
- Viewer and editor code never import from each other.
- `lib/shared` imports from neither side; `lib` never imports from `composables`.
- `lib/import` is the only place that knows both V1 and V2.

### Data Flow

```mermaid
graph TD
    A[projects.json] -->|setupLibrary| B[useViewerStore.remoteProjectList]
    C[Dexie: viewer_projects_cache] -->|useLiveQuery| D[localProjectList]
    B --> E[useViewerLibrary.projectList]
    D --> E
    E -->|displayed in| F[ProjectMenu.vue]
    F -->|loadProject| G[useViewerProjectStore]
    G -->|project.data| H[Viewer Components]
    H -->|save build| I[Dexie: viewer_builds]
```

## Data Persistence

Uses Dexie.js for IndexedDB storage:

| Table                      | Purpose                                  |
| -------------------------- | ---------------------------------------- |
| `viewer_builds`            | User-saved builds/choices in viewer mode |
| `viewer_projects_cache`    | Cached remote projects for offline use   |
| `editor_projects`          | Editor projects                          |
| `editor_projects_versions` | Editor project version history           |

Editor versions other than the current one are gzipped and pruned by a Web
Worker after a save that creates a new version. Counting back from the latest
version, it keeps every version of the last hour, then the last save of each of
the next 20 hours, then of each of the next 30 days.

While the editor page is open, the same worker sweeps deleted projects, at once
and every 5 minutes. A project deleted under 10 days ago keeps every version,
under 21 days the 10 latest, under 30 days the latest, and after that it is
removed.

## Styling System

- **TailwindCSS v4**: Custom configuration in `tailwind.config.mjs`
- **60-column grid**: Extended grid system for flexible layouts
- **PrimeVue themes**: Dark/light via `.dark-theme`/`.light-theme` classes
- **Dynamic styles**: Generated from project style rules at runtime

## URL/Path Resolution

Project `file_url` values are resolved using `document.baseURI` (set by Nuxt from `app.baseURL`):

- **Absolute URLs** (starting with `http`): Used directly
- **Relative paths**: Resolved via standard URL resolution (RFC 3986)

See [viewer-guide.md](viewer-guide.md) for details.

## Key Composables

| Composable         | Purpose                                   |
| ------------------ | ----------------------------------------- |
| `useViewerLibrary` | Project list management, caching, loading |
| `useBackpack`      | Backpack system for tracked items         |
| `usePoints`        | Point/score tracking                      |
| `useSearch`        | Full-text search across choices           |
| `useBuildNotes`    | User notes on builds                      |
| `useProjectSearch` | Editor project search, run in a worker    |
