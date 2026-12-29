import { describe, expect, it } from 'vitest';

import { isSwitch } from './switch';

describe('isSwitch', () => {
  it.each([5, null, 'x', { scoreId: 's' }, { default: 1 }])(
    'is false for %j',
    (value: unknown) => {
      expect(isSwitch(value)).toBe(false);
    },
  );

  it('is true for a default with cases', () => {
    expect(isSwitch({ default: null, cases: [] })).toBe(true);
  });
});
