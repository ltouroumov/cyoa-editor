import { describe, expect, it } from 'vitest';

import { requirementText } from './requirementText';

import type { ConditionTerm } from '~/lib/types/v1';

const term = (over: Partial<ConditionTerm>): ConditionTerm =>
  ({
    id: 't',
    reqId: '',
    orRequired: [],
    required: true,
    showRequired: true,
    type: 'id',
    requireds: [],
    beforeText: '',
    afterText: '',
    ...over,
  }) as ConditionTerm;

const names: Record<string, string> = { a: 'Alpha', b: 'Beta', c: 'Gamma' };
const pointNames: Record<string, string> = { P: 'Points', M: 'Mana' };

const text = (over: Partial<ConditionTerm>, showAlways = false) =>
  requirementText(
    term(over),
    {
      requirementName: (id) => (id === 'hidden' ? null : (names[id] ?? '???')),
      pointTypeName: (id) => pointNames[id],
    },
    showAlways,
  );

describe('requirementText — choices', () => {
  it('names a required choice between the surrounding texts', () => {
    expect(
      text({ reqId: 'a', beforeText: 'Required: ', afterText: ' first ' }),
    ).toBe('Required: Alpha first');
  });

  it('joins the choices of an or term', () => {
    const orRequired = [{ req: 'a' }, { req: 'b' }, { req: '' }, { req: 'c' }];
    expect(text({ type: 'or', orRequired })).toBe('Alpha, Beta, or Gamma');
  });

  it('marks an incompatibility where every condition is listed', () => {
    expect(
      text({ reqId: 'a', required: false, beforeText: 'Required:' }, true),
    ).toBe('Incompatible: Alpha');
  });

  it('hides a term that names only unlabelled variables', () => {
    expect(text({ reqId: 'hidden' })).toBeNull();
    expect(text({ type: 'or', orRequired: [{ req: 'hidden' }] })).toBeNull();
  });
});

describe('requirementText — points', () => {
  const points = (over: Partial<ConditionTerm>) =>
    text({ type: 'points', reqId: 'P', reqPoints: 10, ...over });

  it.each([
    [1, 'Points > 10'],
    [2, 'Points ≥ 10'],
    [3, 'Points = 10'],
    [4, 'Points ≤ 10'],
    [5, 'Points < 10'],
  ])('shows operator %i', (operator, expected) => {
    expect(points({ operator })).toBe(expected);
  });

  it('reads an operator and a threshold stored as strings', () => {
    expect(
      points({
        operator: '5' as unknown as number,
        reqPoints: '10' as unknown as number,
      }),
    ).toBe('Points < 10');
  });

  it('shows >= when there is no operator', () => {
    expect(points({ operator: undefined })).toBe('Points ≥ 10');
  });

  it('keeps the surrounding texts', () => {
    expect(
      points({ operator: 5, beforeText: 'Required:', afterText: 'left' }),
    ).toBe('Required: Points < 10 left');
  });

  it('marks an unknown point type', () => {
    expect(points({ reqId: 'gone', operator: 5 })).toBe('??? < 10');
  });

  it('hides a term that restricts nothing', () => {
    expect(points({ operator: 9 })).toBeNull();
    expect(points({ reqPoints: undefined })).toBeNull();
  });
});

describe('requirementText — point comparison', () => {
  const compare = (over: Partial<ConditionTerm>) =>
    text({ type: 'pointCompare', reqId: 'P', reqId1: 'M', ...over });

  it.each([
    [1, 'Points > Mana'],
    [2, 'Points = Mana'],
    [3, 'Points ≥ Mana'],
  ])('shows operator %i', (operator, expected) => {
    expect(compare({ operator })).toBe(expected);
  });

  it('hides a term that restricts nothing', () => {
    expect(compare({ operator: undefined })).toBeNull();
  });
});

describe('requirementText — unsupported types', () => {
  it('hides a condition type the viewer does not evaluate', () => {
    expect(text({ type: 'other' as ConditionTerm['type'] })).toBeNull();
  });
});
