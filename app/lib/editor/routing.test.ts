import { describe, expect, it } from 'vitest';

import {
  buildHash,
  deserializeScreen,
  parseHash,
  serializeScreen,
} from '~/lib/editor/routing';

describe('editor URL hash', () => {
  it('round-trips the editor state', () => {
    const state = { projectId: 3, root: 'content', screen: 'object:x' };

    expect(parseHash(buildHash(state))).toEqual(state);
    expect(parseHash('')).toEqual({});
  });

  it('names screens by what they edit', () => {
    expect(serializeScreen({ type: 'edit-row', rowId: 'r' })).toBe('object:r');
    expect(deserializeScreen('object:r')).toEqual({
      type: 'object',
      objectId: 'r',
    });
    expect(deserializeScreen('object')).toBeNull();
  });
});
