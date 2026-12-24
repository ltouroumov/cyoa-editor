import { describe, expect, it } from 'vitest';

import {
  cacheKeys,
  mergeCachedItems,
  pruneCachedItems,
} from '~/lib/viewer/library/cacheState';

const item = (rowId: string, count = 1) => ({
  type: 'images.row' as const,
  rowId,
  count,
  size: 1,
});

describe('cacheKeys', () => {
  it('names the project and images being worked on', () => {
    expect(cacheKeys({ images: true })).toEqual(['project', 'images']);
    expect(cacheKeys({ project: false, images: ['r1'] })).toEqual([
      'images.r1',
    ]);
  });
});

describe('cached items', () => {
  it('replaces items of the same row', () => {
    expect(mergeCachedItems([item('a'), item('b')], [item('b', 5)])).toEqual([
      item('a'),
      item('b', 5),
    ]);
  });

  it('drops the deleted rows', () => {
    expect(
      pruneCachedItems([item('a'), item('b')], { deletedCacheItems: ['a'] }),
    ).toEqual([item('b')]);
    expect(pruneCachedItems([item('a')], { deletedAllImages: true })).toEqual(
      [],
    );
  });
});
