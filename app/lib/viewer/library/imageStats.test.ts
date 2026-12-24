import { describe, expect, it } from 'vitest';

import {
  countProjectImages,
  selectionImageStats,
  sumCachedImages,
} from '~/lib/viewer/library/imageStats';

const item = (rowId: string, count: number) => ({
  type: 'images.row' as const,
  rowId,
  count,
  size: 9,
});

describe('image statistics', () => {
  it('counts the images that can be cached', () => {
    const project = {
      rows: [
        {
          image: 'a.png',
          objects: [{ image: '', addons: [{ image: 'b.png' }] }],
        },
      ],
    } as any;

    expect(countProjectImages(project)).toEqual({
      totalRows: 1,
      totalImages: 2,
    });
  });

  it('adds up the cached images', () => {
    expect(sumCachedImages([item('r1', 2), item('r2', 3)])).toEqual({
      count: 5,
      size: 18,
    });
  });

  it('counts the selected rows only', () => {
    const rows = [{ id: 'r1', totalImageCount: 3 }] as any;

    expect(selectionImageStats(rows, [item('r1', 2), item('r2', 5)])).toEqual({
      total: 3,
      cached: 2,
    });
    expect(selectionImageStats([], [item('r1', 2)])).toEqual({
      total: 0,
      cached: 0,
    });
  });
});
