# ICC Neo (Interactive CYOA Creator Neo)

A Nuxt.js web application for creating and viewing interactive Choose Your Own Adventure (CYOA) projects. Designed to be
compatible with the MeanDelay iCYOA viewer format.

## Documentation

| Document                                     | Description                         |
|----------------------------------------------|-------------------------------------|
| [Viewer Guide](./docs/viewer-guide.md)       | Viewer configuration and deployment |
| [Getting Started](./docs/getting-started.md) | Quick setup guide for developers    |
| [Architecture](./docs/architecture.md)       | Project structure and concepts      |
| [Data Formats](./docs/data-formats.md)       | V1 and V2 format specifications     |

## Current Focus

The **Viewer** is the primary focus of development. It reads V1 format projects (MeanDelay compatible) and provides an
enhanced viewing experience with:

- Project browsing and selection
- Choice tracking and backpack system
- Build saving and loading
- Search functionality
- Responsive design with dark/light themes

The **Editor** is an early-stage prototype intended to eventually replace the original ICC editor.

## Quick Start

```bash
# Prerequisites: asdf with the nodejs plugin (see docs/getting-started.md)
asdf install
npm install -g corepack
corepack enable
asdf reshim nodejs

# Clone and install
git clone https://github.com/ltouroumov/cyoa-editor.git
cd cyoa-editor
yarn install

# Run development server
yarn dev
```

See [Getting Started](./docs/getting-started.md) for detailed setup instructions.

## Tech Stack

- **Framework**: Nuxt 4 (SPA mode)
- **Language**: TypeScript (strict mode)
- **UI**: PrimeVue 4, TailwindCSS v4
- **State**: Pinia with persistence
- **Storage**: Dexie (IndexedDB)
- **Package Manager**: Yarn 4 (Berry)

## License

See [LICENSE.txt](./LICENSE.txt) for license information.
