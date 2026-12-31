import { describe, expect, it } from 'vitest';

import { DefaultProject } from '~/lib/editor/defaults';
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
    ]) {
      expect(stackExists([screen], data)).toBe(false);
    }
  });

  // The addon card names the addon `choiceId`, a rebuilt stack `addonId`.
  it('finds the subject of an addon screen under either name', () => {
    const data = structuredClone(DefaultProject);
    for (const key of ['addonId', 'choiceId']) {
      const screen = (id: string) => [{ type: 'edit-addon', [key]: id }];
      expect(stackExists(screen('@default'), data)).toBe(true);
      expect(stackExists(screen('gone'), data)).toBe(false);
    }
  });
});
