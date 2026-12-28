import { describe, expect, it, vi } from 'vitest';

import type { ProjectRow } from '~/lib/types/v1';
import type { BuildState } from '~/lib/types/viewer/selection';
import { isButtonDisabled, pressButton } from '~/lib/viewer/buttons/press';
import { makeLookup, makeProject } from '~/lib/viewer/testing/fixtureProject';

const state = (extra: Partial<BuildState> = {}): BuildState => ({
  selected: {},
  variables: [],
  amounts: {},
  ...extra,
});

// Turns a fixture row (or a new empty one) into a button row.
const setup = (rowId: string, extra: object) => {
  const project = makeProject();
  let row = project.data.rows.find((r) => r.id === rowId);
  if (!row) {
    row = {
      id: rowId,
      requireds: [],
      objects: [],
      allowedChoices: 0,
    } as unknown as ProjectRow;
    project.data.rows.push(row);
  }
  Object.assign(row, { isButtonRow: true, ...extra });
  return { lookup: makeLookup(project), row };
};

const first = () => 0;
const last = () => 0.999999;

const sumRow = {
  buttonTypeRadio: 'sumaddon',
  btnPointAddon: true,
  pointTypeRandom: 'p',
  randomMin: '2',
  randomMax: '5',
};

describe('pressing a button', () => {
  it('never draws an object button', () => {
    const { lookup, row } = setup('obj-buttons', { buttonRandom: true });
    row.objects = [
      { id: 'z', requireds: [], scores: [], isButtonObject: true } as any,
    ];
    expect(isButtonDisabled(lookup, row, state())).toBe(true);
  });

  it('draws a choice not already selected, within the row limit', () => {
    const { lookup, row } = setup('r2', { buttonRandom: true });
    const one = pressButton(lookup, row, state(), first);
    expect(one.selected).toEqual({ c: 1 });
    expect(pressButton(lookup, row, one, first).selected).toEqual({ d: 1 });
  });

  it('never draws a locked or unaffordable choice', () => {
    const { lookup, row } = setup('r1', { buttonRandom: true });
    expect(pressButton(lookup, row, state(), last).selected).toEqual({ m: 1 });
    // e needs a, so the second candidate is b
    const second = () => (1 / 6) * 1.5;
    expect(pressButton(lookup, row, state(), second).selected).toEqual({
      b: 1,
    });
  });

  it('lets later draws see earlier picks, without repeating them', () => {
    const { lookup, row } = setup('r1', {
      buttonRandom: true,
      buttonRandomNumber: '2',
    });
    expect(pressButton(lookup, row, state(), first).selected).toEqual({
      a: 1,
      b: 1,
    });
    // e requires a, so it is drawable only after a
    const rng = vi.fn().mockReturnValueOnce(0).mockReturnValue(0.2);
    expect(pressButton(lookup, row, state(), rng).selected).toEqual({
      a: 1,
      e: 1,
    });
  });

  it.each([
    [0.74, 'c'],
    [0.76, 'd'],
  ])('weighs a roll (%s → %s)', (n, id) => {
    const { lookup, row } = setup('r2', {
      buttonRandom: true,
      isWeightedRandom: true,
    });
    row.objects[0].randomWeight = '300';
    expect(pressButton(lookup, row, state(), () => n).selected).toEqual({
      [id]: 1,
    });
  });

  it('is disabled with nothing to draw, or when the row must be empty', () => {
    const none = setup('r2', { buttonRandom: true, isWeightedRandom: true });
    none.row.objects.forEach((obj) => (obj.randomWeight = 0));
    expect(isButtonDisabled(none.lookup, none.row, state())).toBe(true);

    const empty = setup('r2', { buttonRandom: true, onlyIfNoChoices: true });
    const taken = state({ selected: { c: 1 } });
    expect(isButtonDisabled(empty.lookup, empty.row, taken)).toBe(true);
    expect(isButtonDisabled(empty.lookup, empty.row, state())).toBe(false);

    const zero = setup('r2', { buttonRandom: true, buttonRandomNumber: 0 });
    expect(isButtonDisabled(zero.lookup, zero.row, state())).toBe(true);
  });

  it('toggles a variable, or sets it once', () => {
    const { lookup, row } = setup('vb', { buttonId: 'v1', buttonType: true });
    const on = pressButton(lookup, row, state());
    expect(on.variables).toEqual(['v1']);
    expect(pressButton(lookup, row, on).variables).toEqual([]);

    const once = setup('vb', { buttonId: 'v1' });
    expect(isButtonDisabled(once.lookup, once.row, on)).toBe(true);
    expect(pressButton(once.lookup, once.row, on)).toBe(on);

    const bare = setup('vb', {});
    expect(isButtonDisabled(bare.lookup, bare.row, state())).toBe(true);
  });

  it('re-rolls points and prunes what no longer holds', () => {
    const { lookup, row } = setup('pb', sumRow);
    const high = pressButton(lookup, row, state(), last);
    expect(high.amounts).toEqual({ pb: 5 });

    lookup.getObject('b').requireds = [
      {
        type: 'points',
        required: true,
        reqId: 'p',
        reqPoints: 15,
        operator: 2,
        requireds: [],
      },
    ] as never;
    const low = pressButton(
      lookup,
      row,
      { ...high, selected: { b: 1 } },
      first,
    );
    expect(low).toEqual(state({ amounts: { pb: 2 } }));

    const unknown = setup('pb', { ...sumRow, pointTypeRandom: 'zz' });
    expect(isButtonDisabled(unknown.lookup, unknown.row, state())).toBe(true);
  });

  it('never treats a choice id as a variable', () => {
    const { lookup, row } = setup('vb', { buttonId: 'a', buttonType: true });
    expect(isButtonDisabled(lookup, row, state())).toBe(true);
    expect(pressButton(lookup, row, state()).variables).toEqual([]);
  });

  // Trying a selection re-checks every selected choice, and this runs for each
  // roll button on every change. Only a protected point type can refuse one.
  it('does not try out draws when no point type can refuse them', () => {
    const { lookup, row } = setup('r2', { buttonRandom: true });
    const requireds = vi.fn(() => []);
    Object.defineProperty(lookup.getObject('a'), 'requireds', {
      get: requireds,
    });
    const taken = state({ selected: { a: 1 } });
    lookup.pointTypes.forEach((pt) => (pt.belowZeroNotAllowed = false));

    expect(isButtonDisabled(lookup, row, taken)).toBe(false);
    expect(requireds).not.toHaveBeenCalled();
  });
});
