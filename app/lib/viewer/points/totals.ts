import * as R from 'ramda';

import type { PointType, ProjectObj, Score } from '~/lib/types/v1';
import type {
  ButtonState,
  ProjectLookup,
  ScoreAcc,
  Selections,
} from '~/lib/types/viewer/selection';
import { emptyButtonState } from '~/lib/viewer/buttons/rules';
import { buildConditions } from '~/lib/viewer/conditions';
import { counterSums } from '~/lib/viewer/points/counter';
import {
  collectPointMutators,
  resolvePointTotals,
} from '~/lib/viewer/points/pointMutators';

type ScoreRes = { id: string } & ScoreAcc;

// Amounts rolled by point buttons and counted picks are part of the starting sum.
const startingSums = (
  lookup: ProjectLookup,
  amounts: Record<string, number>,
  selected: Selections,
): Record<string, number> => {
  const sums: Record<string, number> = R.pipe(
    R.map(({ id, startingSum }: PointType): [string, number] => [
      id,
      startingSum,
    ]),
    R.fromPairs,
  )(lookup.pointTypes);

  for (const [rowId, amount] of Object.entries(amounts)) {
    const pointTypeId = lookup.getRow(rowId)?.pointTypeRandom;
    if (pointTypeId !== undefined && pointTypeId in sums) {
      sums[pointTypeId] += amount;
    }
  }

  for (const [pointTypeId, count] of Object.entries(
    counterSums(lookup, selected),
  )) {
    sums[pointTypeId] += count;
  }

  return sums;
};

export const computeSelectionScores = (
  lookup: ProjectLookup,
  selected: Selections,
  globalSelected?: Selections,
  buttons: ButtonState = emptyButtonState(),
): Record<string, ScoreAcc> => {
  // Conditions see active variables as well as selected choices.
  const _globalSelectedIds = [
    ...R.keys(globalSelected ?? selected),
    ...buttons.variables,
  ];
  const _selectedIds = R.keys(selected);

  // A `type: points` condition on a score is evaluated against the base
  // (pre-delta) sums: the running totals aren't known while they are still
  // being computed here. This mirrors the legacy viewer's order-dependent
  // behaviour closely enough for a rare edge case.
  const _startingSums = startingSums(
    lookup,
    buttons.amounts,
    globalSelected ?? selected,
  );

  return R.pipe(
    R.map((id: string): { obj: ProjectObj; count: number } => ({
      obj: lookup.getObject(id),
      count: selected[id],
    })),

    R.chain(({ obj, count }) => {
      return R.pipe(
        R.filter((score: Score) => {
          const pointType = lookup.getPointType(score.id);
          const cond = buildConditions(score);
          return (
            cond(_globalSelectedIds, _startingSums) &&
            (R.isEmpty(pointType.activatedId) ||
              R.includes(pointType.activatedId, _globalSelectedIds))
          );
        }),
        R.map(({ id, value }: Score): ScoreRes => {
          const valueInt = Number.parseInt(value);
          return {
            id,
            cost: valueInt > 0 ? valueInt * count : 0,
            gain: valueInt < 0 ? -(valueInt * count) : 0,
          };
        }),
      )(obj.scores);
    }),
    R.reduceBy(
      (acc: ScoreAcc, cur: ScoreAcc): ScoreAcc => ({
        cost: acc.cost + cur.cost,
        gain: acc.gain + cur.gain,
      }),
      { cost: 0, gain: 0 },
      ({ id }: ScoreRes) => id,
    ),
  )(_selectedIds);
};

// Point totals a given selection would produce:
//   round( (startingSum + gain) · Π multipliers / Π dividers − cost )
// Additive score deltas fold in first; the legacy `multiplyPointtypeIsOn` /
// `dividePointtypeIsOn` choice functions then scale the point gain before the
// costs are subtracted. Point types with no multiplier/divider keep their
// exact `startingSum + gain − cost` value (no rounding).
export const computePointTotals = (
  lookup: ProjectLookup,
  selected: Selections,
  buttons: ButtonState = emptyButtonState(),
): Record<string, number> => {
  const sums = startingSums(lookup, buttons.amounts, selected);
  const acc = computeSelectionScores(lookup, selected, undefined, buttons);
  const mutators = collectPointMutators(R.keys(selected), lookup.getObject);
  return resolvePointTotals({
    pointTypeIds: R.union(R.keys(sums), R.keys(acc)),
    startingSum: (id) => sums[id] ?? 0,
    gain: (id) => acc[id]?.gain ?? 0,
    cost: (id) => acc[id]?.cost ?? 0,
    mutators,
  });
};
