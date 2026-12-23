import { describe, expect, it } from 'vitest';

import { toConditionTerm } from './condition';

import type { ConditionTerm } from '~/composables/project/types/v1';

const term = (required: boolean): ConditionTerm =>
  ({
    type: 'id',
    required,
    reqId: 'a',
    reqId1: 'b',
    reqId2: 'c',
    reqId3: 'd',
    reqId4: 'e',
    orRequired: [],
    requireds: [],
  }) as unknown as ConditionTerm;

describe('toConditionTerm', () => {
  it('converts every reqIdN of a required-id term', () => {
    expect(toConditionTerm([term(true)])).toEqual({
      allOf: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ isSelected: id })),
    });
  });

  it('converts every reqIdN of an incompatible-id term', () => {
    expect(toConditionTerm([term(false)])).toEqual({
      allOf: ['a', 'b', 'c', 'd', 'e'].map((id) => ({ isNotSelected: id })),
    });
  });
});
