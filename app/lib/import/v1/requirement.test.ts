import { describe, expect, it } from 'vitest';

import { rawRefs } from './refs';
import { convertRequirement } from './requirement';

import type { ConditionTerm } from '~/lib/types/v1';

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

describe('convertRequirement', () => {
  it.each([
    ['id', true, 'required', 'all'],
    ['id', false, 'incompatible', 'any'],
    ['or', true, 'required', 'any'],
    ['or', false, 'incompatible', 'all'],
  ] as const)('%s required=%s is %s / %s', (type, required, outType, mode) => {
    const term = v1({
      type,
      required,
      reqId: type === 'id' ? 'a' : '',
      reqId1: type === 'id' ? 'b' : '',
      orRequired:
        type === 'or' ? [{ req: 'a' }, { req: '' }, { req: 'b' }] : [],
    });
    expect(convertRequirement(term, rawRefs)).toMatchObject({
      type: outType,
      mode,
      terms: [{ isSelected: 'a' }, { isSelected: 'b' }],
    });
  });

  it('tests a variable where the id names one', () => {
    const refs = { ...rawRefs, variable: (id: string) => `var:${id}` };
    expect(
      convertRequirement(v1({ reqId: 'v', required: false }), refs),
    ).toMatchObject({ type: 'incompatible', terms: [{ isSet: 'var:v' }] });
  });

  it('keeps point tests', () => {
    expect(
      convertRequirement(
        v1({ type: 'points', required: false, reqId: 'p', reqPoints: 3 }),
        rawRefs,
      ),
    ).toMatchObject({
      type: 'incompatible',
      mode: 'any',
      terms: [{ compare: [{ score: 'p' }, '>=', 3] }],
    });
  });

  it('turns nested requirements into activeWhen', () => {
    const term = v1({ reqId: 'y', requireds: [v1({ reqId: 'x' })] });
    expect(convertRequirement(term, rawRefs)?.activeWhen).toEqual({
      isSelected: 'x',
    });
  });

  it('keeps labels and visibility', () => {
    expect(
      convertRequirement(
        v1({ reqId: 'a', showRequired: true, beforeText: 'Needs' }),
        rawRefs,
        (text) => `${text}!`,
      ),
    ).toMatchObject({ hidden: false, beforeText: 'Needs!' });
  });

  it('skips a blank requirement', () => {
    expect(convertRequirement(v1({ reqId: '' }), rawRefs)).toBeNull();
  });
});
