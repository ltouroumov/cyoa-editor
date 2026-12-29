import { describe, expect, it } from 'vitest';

import { conditionText } from './conditionText';

import type { ConditionTerm } from '~/lib/types/v2/condition';

const getName = (id: string) => id.toUpperCase();

const cases: [ConditionTerm, string][] = [
  [
    { allOf: [{ isSelected: 'a' }, { isNotSelected: 'b' }] },
    'all("A", not("B"))',
  ],
  [{ anyOf: [{ isSelected: 'a' }, { always: true }] }, 'any("A", always)'],
  [{ isSet: 'v' }, 'set("V")'],
  [{ not: { isSelected: 'a' } }, 'not("A")'],
  [{ compare: [{ count: 'a' }, '>=', { score: 's' }] }, 'count("A") >= "S"'],
  [{ compare: [{ score: 's' }, '<', 3] }, '"S" < 3'],
  [{ if: { isSelected: 'a' }, then: { isSelected: 'b' } }, 'if("A", "B")'],
  [
    {
      if: { isSelected: 'a' },
      then: { isSelected: 'b' },
      else: { always: true },
    },
    'if("A", "B", always)',
  ],
];

describe('conditionText', () => {
  it.each(cases)('writes %j', (term, text) => {
    expect(conditionText(term, getName)).toBe(text);
  });
});
