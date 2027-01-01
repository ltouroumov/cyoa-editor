import { describe, expect, it } from 'vitest';

import { navigationPageIds, pageUses } from './pages';

import type { ProjectConfig } from '~/lib/types/v2';

const config: ProjectConfig = {
  pages: {
    start: 'home',
    navigation: [
      { id: 'e1', page: 'home' },
      { id: 'e2', label: 'Powers', children: [{ id: 'e3', page: 'shard' }] },
    ],
  },
  backpack: { tabs: [{ page: 'bag' }] },
};

describe('where pages are used', () => {
  it('lists the pages of the navigation, sub-levels included', () => {
    expect(navigationPageIds(config.pages.navigation)).toEqual([
      'home',
      'shard',
    ]);
  });

  it.each([
    ['home', ['navigation', 'start']],
    ['shard', ['navigation']],
    ['bag', ['backpack']],
    ['other', []],
  ])('says where %s is used', (id, uses) => {
    expect(pageUses(config, id)).toEqual(uses);
  });
});
