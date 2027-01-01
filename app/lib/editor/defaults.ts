import type {
  Project,
  ProjectConfig,
  ProjectContent,
  ProjectMedia,
  ProjectStyles,
} from '~/lib/types/v2';
import { ObjectType } from '~/lib/types/v2/objects/base';
import { ComponentType } from '~/lib/types/v2/objects/components/choice';
import { StyleTarget } from '~/lib/types/v2/styles';

export const FORMAT_VERSION = 2;
export const BACKPACK_PAGE_ID = '@backpack';
export const BACKPACK_VIEW_ID = '@backpack.view';

export const DefaultProjectContent: ProjectContent = {
  objects: {
    '@default': {
      id: '@default',
      type: ObjectType.page,
      name: 'Default',
      pageType: 'main',
      requirements: {},
    },
    [BACKPACK_PAGE_ID]: {
      id: BACKPACK_PAGE_ID,
      type: ObjectType.page,
      name: 'Backpack',
      pageType: 'backpack',
      requirements: {},
    },
    [BACKPACK_VIEW_ID]: {
      id: BACKPACK_VIEW_ID,
      type: ObjectType.row,
      name: 'Backpack',
      header: { title: 'Backpack' },
      layout: { itemAlign: 'left', itemWidth: 20 },
      requirements: {},
      components: {
        [ComponentType.BackpackView]: {
          type: ComponentType.BackpackView,
          showScores: true,
        },
      },
    },
  },
  children: {
    '@root': [{ id: '@default' }, { id: BACKPACK_PAGE_ID }],
    '@default': [],
    [BACKPACK_PAGE_ID]: [{ id: BACKPACK_VIEW_ID }],
    [BACKPACK_VIEW_ID]: [],
  },
  scores: {},
  groups: {},
  variables: {},
  words: {},
};

export const DefaultProjectConfig: ProjectConfig = {
  pages: {
    start: '@default',
    navigation: [{ id: '@default.entry', page: '@default' }],
  },
  backpack: {
    tabs: [{ page: BACKPACK_PAGE_ID }],
  },
};

export const DefaultProjectStyles: ProjectStyles = {
  rules: {},
  defaults: {
    [StyleTarget.page]: '@default.page',
    [StyleTarget.row]: '@default.row',
    [StyleTarget.choice]: '@default.choice',
  },
};

export const DefaultProjectMedia: ProjectMedia = {
  images: {},
};

export const DefaultProject: Project = {
  formatVersion: FORMAT_VERSION,
  content: DefaultProjectContent,
  config: DefaultProjectConfig,
  styles: DefaultProjectStyles,
  media: DefaultProjectMedia,
  clipboard: [],
};
