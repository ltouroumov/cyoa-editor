import { describe, expect, it } from 'vitest';

import { searchChoices } from '~/lib/editor/search';
import { ObjectType } from '~/lib/types/v2/objects/base';

const choices = Array.from({ length: 60 }, (_, i) => ({
  id: `c${i}`,
  name: 'Sword',
  type: ObjectType.choice,
})) as any;

describe('searchChoices', () => {
  it('returns the first 50 matches and counts them all', () => {
    const result = searchChoices(choices, 'sword');

    expect(result.choices).toHaveLength(50);
    expect(result.count).toBe(60);
  });

  it('finds nothing for an empty query', () => {
    expect(searchChoices(choices, '').count).toBe(0);
  });
});
