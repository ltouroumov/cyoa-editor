import { describe, expect, it } from 'vitest';

import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import {
  buttonKind,
  choiceWeight,
  drawCount,
  rollRange,
  variableIds,
  variableLabel,
} from '~/lib/viewer/buttons/rules';

const r = (extra: object) =>
  ({ objects: [], ...extra }) as unknown as ProjectRow;

describe('button rules', () => {
  it('tells the kinds apart', () => {
    const sum = { buttonTypeRadio: 'sumaddon', buttonRandom: true };
    expect(buttonKind(r({ ...sum, btnPointAddon: true }))).toBe('points');
    expect(buttonKind(r(sum))).toBe('roll');
    expect(buttonKind(r({ buttonId: 'v' }))).toBe('variable');
  });

  it('collects variable ids, leaving out choice ids', () => {
    const rows = [
      r({ isButtonRow: true, buttonId: 'v2', objects: [{ id: 'v1' }] }),
      r({ isButtonRow: true, buttonRandom: true, buttonId: 'roll' }),
      r({ buttonId: 'plainrow' }),
    ];
    const variables = [{ id: 'v1' }, { id: 'v3' }];
    expect(variableIds({ rows, variables })).toEqual(['v3', 'v2']);
    expect(variableIds({ rows: [] })).toEqual([]);
  });

  it('names a variable after its first button', () => {
    const rows = [
      r({ isButtonRow: true, buttonId: 'v', buttonText: 'Hard' }),
      r({ isButtonRow: true, buttonId: 'v', buttonText: 'Other' }),
    ];
    expect(variableLabel(rows, 'v')).toBe('Hard');
    expect(variableLabel(rows, 'x')).toBeUndefined();
  });

  it.each([
    [undefined, 1],
    ['', 1],
    ['abc', 1],
    ['3', 3],
    [2, 2],
    [0, 0],
    ['-1', 0],
  ])('draws %s → %s', (value, count) => {
    expect(drawCount(r({ buttonRandomNumber: value }))).toBe(count);
  });

  it.each([
    [undefined, 100],
    ['', 100],
    ['x', 100],
    ['300', 300],
    [0, 0],
    [-5, 0],
  ])('weighs %s → %s', (randomWeight, weight) => {
    expect(choiceWeight({ randomWeight } as unknown as ProjectObj)).toBe(
      weight,
    );
  });

  it('reads a range, swapping and defaulting to 0', () => {
    expect(rollRange(r({ randomMin: '5', randomMax: 2 }))).toEqual([2, 5]);
    expect(rollRange(r({ randomMax: '4' }))).toEqual([0, 4]);
    expect(rollRange(r({ randomMin: 'x', randomMax: null }))).toEqual([0, 0]);
  });
});
