import { describe, expect, it } from 'vitest';

import { DefaultProject } from './defaults';

describe('DefaultProject', () => {
  it('starts with a main page and a backpack listing everything', () => {
    const { content, config, formatVersion } = DefaultProject;

    expect(formatVersion).toBe(2);
    expect(config).toEqual({
      pages: {
        start: '@default',
        navigation: [{ id: '@default.entry', page: '@default' }],
      },
      backpack: { tabs: [{ page: '@backpack' }] },
    });
    expect(content.objects['@default']).toMatchObject({
      pageType: 'main',
      requirements: {},
    });
    expect(content.objects['@backpack']).toMatchObject({
      pageType: 'backpack',
      requirements: {},
    });
    expect(content.children).toEqual({
      '@root': [{ id: '@default' }, { id: '@backpack' }],
      '@default': [],
      '@backpack': [{ id: '@backpack.view' }],
      '@backpack.view': [],
    });
    expect(content.objects['@backpack.view']).toMatchObject({
      type: 'row',
      components: {
        'backpack-view': { type: 'backpack-view', showScores: true },
      },
    });
  });
});
