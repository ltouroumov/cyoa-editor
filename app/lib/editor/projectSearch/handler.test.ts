import { describe, expect, it } from 'vitest';

import { createSearchHandler } from '~/lib/editor/projectSearch/handler';

const sword = {
  id: 'c',
  kind: 'choice' as const,
  label: 'Sword',
  names: ['Sword'],
  text: [],
};

describe('createSearchHandler', () => {
  it('searches what was loaded last', () => {
    const handle = createSearchHandler();
    const find = () =>
      handle({ type: 'search', requestId: 7, query: 'sword' }) as any;

    expect(handle({ type: 'load', loadId: 1, entries: [sword] })).toEqual({
      type: 'ready',
      loadId: 1,
    });
    expect(find().requestId).toBe(7);
    expect(find().results.nameCount).toBe(1);

    handle({ type: 'load', loadId: 2, entries: [] });
    expect(find().results.nameCount).toBe(0);
  });

  it('answers a failure with an error', () => {
    const handle = createSearchHandler();
    expect(handle({ type: 'load', loadId: 1, entries: null as any }).type).toBe(
      'error',
    );
  });
});
