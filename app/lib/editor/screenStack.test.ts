import { describe, expect, it } from 'vitest';

import { DefaultProject } from '~/lib/editor/defaults';
import { deserializeScreen, serializeScreen } from '~/lib/editor/routing';
import { buildStackFromObjectId, stackExists } from '~/lib/editor/screenStack';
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

describe('stackExists', () => {
  it('tells whether every screen of a stack still has its subject', () => {
    const data = structuredClone(DefaultProject);
    const page = data.content.children['@root']![0]!.id;
    expect(stackExists([], data)).toBe(true);
    expect(stackExists([{ type: 'edit-page', pageId: page }], data)).toBe(true);
    for (const screen of [
      { type: 'edit-page', pageId: 'gone' },
      { type: 'edit-row', rowId: 'gone' },
      { type: 'edit-choice', choiceId: 'gone' },
      { type: 'edit-score', scoreId: 'gone' },
      { type: 'edit-style', styleId: 'gone' },
      { type: 'edit-image', imageId: 'gone' },
      { type: 'edit-addon', addonId: 'gone' },
      { type: 'edit-button', buttonId: 'gone' },
    ]) {
      expect(stackExists([screen], data)).toBe(false);
    }
  });
});

describe('addon and button screens', () => {
  const nested = (type: ObjectType, id: string) =>
    ({
      ...source,
      objects: new Map([...source.objects, [id, { id, type }]]),
      getParents: () => ['p', 'r', id],
    }) as any;

  it.each([
    [ObjectType.addon, { type: 'edit-addon', addonId: 'x' }],
    [ObjectType.button, { type: 'edit-button', buttonId: 'x' }],
  ])('survives the URL: %s', (type, screen) => {
    const { objectId, type: hint } = deserializeScreen(
      serializeScreen(screen),
    )!;
    expect(
      buildStackFromObjectId(nested(type, 'x'), objectId, hint).at(-1),
    ).toEqual(screen);
  });

  it('opens nothing for a URL that names no object', () => {
    expect(buildStackFromObjectId(source, 'undefined', 'object')).toEqual([]);
  });
});
