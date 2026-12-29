import { describe, expect, it } from 'vitest';

import { getLimitMode, limitForMode, limitText } from './rowLimit';

describe('row limit', () => {
  it.each([
    [undefined, 'unlimited'],
    [true, 'unlimited'],
    [false, 'none'],
    [2, 'limited'],
    [0, 'limited'],
  ] as const)('reads %s as %s', (value, mode) => {
    expect(getLimitMode(value)).toBe(mode);
  });

  it('writes each mode, starting a limit at one', () => {
    expect(limitForMode('unlimited')).toBeUndefined();
    expect(limitForMode('none')).toBe(false);
    expect(limitForMode('limited')).toBe(1);
  });

  it('summarises a switched limit', () => {
    const when = { isSelected: 'a' };
    expect(
      limitText({ default: false, cases: [{ id: 'x', when, value: 2 }] }),
    ).toBe('None (1 case)');
  });
});
