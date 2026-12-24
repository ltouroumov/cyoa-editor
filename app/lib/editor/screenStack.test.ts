import { describe, expect, it } from 'vitest';

import { buildStackFromObjectId } from '~/lib/editor/screenStack';
import { ObjectType } from '~/lib/types/v2/objects/base';

const source = {
  objects: new Map([
    ['p', { id: 'p', type: ObjectType.page }],
    ['r', { id: 'r', type: ObjectType.row }],
  ]),
  scores: new Map([['s', {}]]),
  styles: { rules: {} },
  media: { images: {} },
  getParents: () => ['p', 'r'],
} as any;

describe('buildStackFromObjectId', () => {
  it('rebuilds the screens leading to an object', () => {
    expect(buildStackFromObjectId(source, 'r')).toEqual([
      { type: 'edit-page', pageId: 'p' },
      { type: 'edit-row', rowId: 'r' },
    ]);
  });

  it('opens a score directly and ignores unknown ids', () => {
    expect(buildStackFromObjectId(source, 's')).toEqual([
      { type: 'edit-score', scoreId: 's' },
    ]);
    expect(buildStackFromObjectId(source, 'nope')).toEqual([]);
  });
});
