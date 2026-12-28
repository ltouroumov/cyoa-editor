import { describe, expect, it } from 'vitest';

import type { ProjectRow } from '~/lib/types/v1';
import { isButtonDisabled } from '~/lib/viewer/buttons/press';
import { formatLegacyExportCode } from '~/lib/viewer/export';
import { parseImportCode } from '~/lib/viewer/importCode';
import { counterPointType } from '~/lib/viewer/points/counter';
import { computePointTotals } from '~/lib/viewer/points/totals';
import { applySelection } from '~/lib/viewer/selection/select';
import { makeCounterProject } from '~/lib/viewer/testing/counterProject';
import { makeLookup } from '~/lib/viewer/testing/fixtureProject';

const lookup = makeLookup(makeCounterProject());
const empty = { selected: {}, variables: [], amounts: {} };

describe('point-type counters', () => {
  it('adds the pick counts to the point type', () => {
    const totals = computePointTotals(lookup, { x: 2, y: 1 });
    expect(totals.c).toBe(3);
    expect(totals.p).toBe(7);
  });

  it('leaves other multiple choices alone', () => {
    expect(computePointTotals(lookup, { own: 2 }).c).toBe(0);
    expect(counterPointType(lookup, lookup.getObject('own'))).toBeNull();
    expect(counterPointType(lookup, lookup.getObject('lost'))).toBeNull();
  });

  it('does not count in a point type the choice itself scores on', () => {
    expect(counterPointType(lookup, lookup.getObject('paid'))).toBeNull();
    expect(computePointTotals(lookup, { paid: 2 }).p).toBe(0);

    // A balance above the maximum does not stop the pick
    const rich = { ...empty, selected: {} };
    expect(applySelection(lookup, rich, 'paid', true)?.selected).toEqual({
      paid: 1,
    });
  });

  it('keeps imported counts, even past the limit', () => {
    const next = applySelection(lookup, empty, { x: 2, y: 2 }, true);
    expect(next?.selected).toEqual({ x: 2, y: 2 });
  });

  it('survives a round trip through a legacy code', () => {
    const code = formatLegacyExportCode({ x: 2 }, lookup.getObject);
    const { selections } = parseImportCode(code)!;
    expect(selections).toEqual({ x: 2 });
    expect(computePointTotals(lookup, selections).c).toBe(2);
  });

  it('drops what needed the count along with the pick', () => {
    const state = { ...empty, selected: { x: 2, need: 1 } };
    const next = applySelection(lookup, state, 'x', false);
    expect(next?.selected).toEqual({});
  });

  it('stops a random button drawing past the limit', () => {
    const row = {
      id: 'roll',
      isButtonRow: true,
      buttonRandom: true,
      allowedChoices: 0,
      objects: [lookup.getObject('x')],
    } as unknown as ProjectRow;
    const state = { ...empty, selected: { y: 3 } };
    expect(isButtonDisabled(lookup, row, state)).toBe(true);
    expect(isButtonDisabled(lookup, row, empty)).toBe(false);
  });
});
