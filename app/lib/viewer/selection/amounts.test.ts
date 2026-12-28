import { describe, expect, it } from 'vitest';

import type { ProjectObj } from '~/lib/types/v1';
import {
  amountBounds,
  applySelection,
  decrementAmount,
  incrementAmount,
  nextAmount,
} from '~/lib/viewer/selection/select';
import { makeCounterProject } from '~/lib/viewer/testing/counterProject';
import { makeLookup } from '~/lib/viewer/testing/fixtureProject';

const choice = (min: unknown, max: unknown) =>
  ({
    numMultipleTimesMinus: min,
    numMultipleTimesPluss: max,
  }) as ProjectObj;

const empty = { selected: {}, variables: [], amounts: {} };

describe('bounds of a multiple choice', () => {
  it('reads numbers and numeric text', () => {
    expect(amountBounds(choice('-2', 5))).toEqual({ min: -2, max: 5 });
  });

  it.each([undefined, null, '', 'abc', Number.NaN])(
    'treats %s as no upper limit and a lower limit of zero',
    (bad) => {
      expect(amountBounds(choice(bad, bad))).toEqual({
        min: 0,
        max: Infinity,
      });
      expect(incrementAmount(choice(bad, bad), 2, 1)).toBe(3);
      expect(decrementAmount(choice(bad, bad), 2, 1)).toBe(1);
    },
  );

  it('keeps counting in a point type without bounds', () => {
    const project = makeCounterProject();
    const lookup = makeLookup(project);
    const x = lookup.getObject('x');
    Object.assign(x, {
      numMultipleTimesMinus: undefined,
      numMultipleTimesPluss: 'lots',
    });
    const state = { ...empty, selected: { x: 2 } };
    expect(nextAmount(lookup, state, x, 1)).toBe(3);
    expect(nextAmount(lookup, state, x, -1)).toBe(1);
    expect(applySelection(lookup, empty, 'x', true)?.selected).toEqual({
      x: 1,
    });
  });

  it('restores a saved count that is not a number as one pick', () => {
    const lookup = makeLookup(makeCounterProject());
    const next = applySelection(
      lookup,
      empty,
      { x: Number.NaN, own: null as unknown as number, a: 1 },
      true,
    );
    expect(next?.selected).toEqual({ x: 1, own: 1, a: 1 });
  });
});
