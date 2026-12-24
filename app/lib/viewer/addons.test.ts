import { describe, expect, it } from 'vitest';

import { isAddonEnabled } from '~/lib/viewer/addons';

describe('isAddonEnabled', () => {
  const addon = {
    requireds: [{ type: 'id', required: true, reqId: 'a', requireds: [] }],
  } as any;

  it('follows the requirements of the addon', () => {
    expect(isAddonEnabled(addon, ['a'], {})).toBe(true);
    expect(isAddonEnabled(addon, [], {})).toBe(false);
  });
});
