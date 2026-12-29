import { describe, expect, it } from 'vitest';

import { toConditionTerm } from './condition';
import { rawRefs } from './v1/refs';

import type { ConditionTerm } from '~/lib/types/v1';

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

const v1 = (over: Partial<ConditionTerm>): ConditionTerm => ({
  id: '',
  reqId: '',
  orRequired: [],
  required: true,
  showRequired: false,
  type: 'id',
  requireds: [],
  beforeText: '',
  afterText: '',
  ...over,
});

describe('toConditionTerm', () => {
  it('treats nested requirements as a guard', () => {
    const inner = v1({ reqId: 'x' });
    expect(toConditionTerm([v1({ reqId: 'y', requireds: [inner] })])).toEqual({
      if: { isSelected: 'x' },
      then: { isSelected: 'y' },
    });
  });

  it('drops a guard that always holds, and a guarded term that always does', () => {
    const blank = v1({ type: 'points', reqId: 'p' });
    expect(toConditionTerm([v1({ reqId: 'y', requireds: [blank] })])).toEqual({
      isSelected: 'y',
    });
    expect(
      toConditionTerm([{ ...blank, requireds: [v1({ reqId: 'x' })] }]),
    ).toBeUndefined();
  });

  it('converts point thresholds and comparisons', () => {
    expect(
      toConditionTerm([
        v1({ type: 'points', reqId: 'p', reqPoints: 5, operator: 4 }),
      ]),
    ).toEqual({ compare: [{ score: 'p' }, '<=', 5] });
    expect(
      toConditionTerm([
        v1({ type: 'points', required: false, reqId: 'p', reqPoints: 5 }),
      ]),
    ).toEqual({ not: { compare: [{ score: 'p' }, '>=', 5] } });
    expect(
      toConditionTerm([
        v1({ type: 'pointCompare', reqId: 'p', reqId1: 'q', operator: 2 }),
      ]),
    ).toEqual({ compare: [{ score: 'p' }, '==', { score: 'q' }] });
  });

  it('counts an unknown point type as zero', () => {
    const refs = { ...rawRefs, score: () => undefined };
    expect(
      toConditionTerm(
        [v1({ type: 'points', reqId: 'gone', reqPoints: 1 })],
        refs,
      ),
    ).toEqual({ compare: [0, '>=', 1] });
  });

  it('ignores a blank operator', () => {
    expect(
      toConditionTerm([
        v1({ type: 'points', reqId: 'p', reqPoints: 5, operator: 0 }),
      ]),
    ).toBeUndefined();
  });

  it('tells variables from choices', () => {
    const refs = {
      ...rawRefs,
      variable: (id: string) => (id === 'v' ? 'v' : undefined),
    };
    expect(toConditionTerm([v1({ reqId: 'v' })], refs)).toEqual({ isSet: 'v' });
    expect(
      toConditionTerm([v1({ required: false, reqId: 'v' })], refs),
    ).toEqual({ not: { isSet: 'v' } });
  });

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
