import { describe, expect, it } from 'vitest';

import {
  canEditActiveWhen,
  defaultValueText,
  getActiveWhen,
  scoreLines,
  setActiveWhen,
  setScoreLine,
} from './scoreLine';

import { type ObjectScore, ScoreType } from '~/lib/types/v2/score';

const line = (value: number) => ({ scoreId: 'p', type: ScoreType.Cost, value });
const when = { isSelected: 'a' };
const plain: ObjectScore = { id: 's', line: line(1) };
const switched: ObjectScore = {
  id: 's',
  line: {
    default: line(1),
    cases: [
      { id: 'x', when, value: line(2) },
      { id: 'y', when: { isSelected: 'b' }, value: null },
    ],
  },
};

describe('scoreLine', () => {
  it('adds and removes the condition of a plain line', () => {
    const conditional = setActiveWhen(plain, when);
    expect(conditional.line).toMatchObject({
      default: null,
      cases: [{ when, value: line(1) }],
    });
    expect(getActiveWhen(conditional)).toEqual(when);
    expect(setActiveWhen(conditional, undefined)).toEqual(plain);
  });

  it('cannot edit the condition of a switch with alternatives', () => {
    expect(canEditActiveWhen(plain)).toBe(true);
    expect(canEditActiveWhen(setActiveWhen(plain, when))).toBe(true);
    expect(canEditActiveWhen(switched)).toBe(false);
    expect(getActiveWhen(switched)).toBeUndefined();
    expect(setActiveWhen(switched, undefined)).toBe(switched);
  });

  it('lists the lines that score something', () => {
    expect(scoreLines(plain)).toEqual([{ key: 'default', line: line(1) }]);
    expect(scoreLines(switched).map((entry) => entry.key)).toEqual([
      'default',
      'x',
    ]);
  });

  it('changes only the named line', () => {
    expect(setScoreLine(switched, 'x', line(9)).line).toMatchObject({
      default: line(1),
      cases: [
        { id: 'x', when, value: line(9) },
        { id: 'y', value: null },
      ],
    });
    expect(setScoreLine(plain, 'default', line(9)).line).toEqual(line(9));
  });

  it('summarises a switched starting value', () => {
    expect(defaultValueText(5)).toBe('5');
    expect(
      defaultValueText({ default: 5, cases: [{ id: 'x', when, value: 9 }] }),
    ).toBe('5 (1 case)');
  });
});
