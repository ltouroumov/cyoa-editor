import { expect, it } from 'vitest';

import { resultLocation } from '~/lib/editor/projectSearch/location';
import { ObjectType } from '~/lib/types/v2/objects/base';

const source = {
  objects: new Map([
    ['p', { id: 'p', type: ObjectType.page }],
    ['x', { id: 'x', type: ObjectType.row }],
  ]),
  scores: new Map([['x', {}]]),
  styles: { rules: { st: {} } },
  media: { images: { m: {} } },
  getParents: () => ['p', 'x'],
} as any;

const page = { type: 'edit-page', pageId: 'p' };
const toRow = [page, { type: 'edit-row', rowId: 'x' }];

it.each([
  ['row', 'x', 'content', toRow],
  ['score', 'x', 'scores', [{ type: 'edit-score', scoreId: 'x' }]],
  ['style', 'st', 'styles', [{ type: 'edit-style', styleId: 'st' }]],
  ['image', 'm', 'media', [{ type: 'edit-image', imageId: 'm' }]],
  ['variable', 'v', 'variables', []],
  ['group', 'g', 'groups', []],
  ['word', 'w', 'words', []],
] as const)('opens a %s', (kind, id, root, stack) => {
  expect(resultLocation(source, { kind, id })).toEqual({ root, stack });
});

it.each(['page', 'choice', 'addon', 'button'] as const)(
  'opens a %s in the content section',
  (kind) => {
    expect(resultLocation(source, { kind, id: 'x' })).toEqual({
      root: 'content',
      stack: toRow,
    });
  },
);
