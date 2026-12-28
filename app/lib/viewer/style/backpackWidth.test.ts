import { describe, expect, it } from 'vitest';

import { backpackWidth } from '~/lib/viewer/style/backpackWidth';

describe('backpackWidth', () => {
  it('reads a number or a numeric string as pixels', () => {
    expect(backpackWidth({ backPackWidth: 1200 })).toBe('1200px');
    expect(backpackWidth({ backPackWidth: '900' })).toBe('900px');
  });

  it('leaves the width open when unset or unusable', () => {
    for (const backPackWidth of [undefined, '', 0, -5, 'wide']) {
      expect(backpackWidth({ backPackWidth })).toBeUndefined();
    }
    expect(backpackWidth(undefined)).toBeUndefined();
  });
});
