/** What pressing a row's button does. */
import * as R from 'ramda';

import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import type { BuildState, ProjectLookup } from '~/lib/types/viewer/selection';
import {
  buttonKind,
  choiceWeight,
  drawCount,
  rollRange,
} from '~/lib/viewer/buttons/rules';
import { isUnclickable } from '~/lib/viewer/choiceView';
import { buildConditions } from '~/lib/viewer/conditions';
import { counterPointType } from '~/lib/viewer/points/counter';
import { computePointTotals } from '~/lib/viewer/points/totals';
import {
  applyButtonState,
  applySelection,
} from '~/lib/viewer/selection/select';

export type Rng = () => number;

/** Whether a draw may land on this choice. */
function drawable(
  lookup: ProjectLookup,
  row: ProjectRow,
  state: BuildState,
  drawn: ReadonlySet<string>,
): (obj: ProjectObj) => boolean {
  const activeIds = [...R.keys(state.selected), ...state.variables];
  const points = computePointTotals(lookup, state.selected, state);
  // Only a protected point type or a full counter can refuse a selection.
  // Trying one out is costly, so it is skipped when neither applies.
  const hasProtected = lookup.pointTypes.some(
    (pt) => pt.belowZeroNotAllowed === true,
  );

  return (obj) =>
    !row.isInfoRow &&
    !isUnclickable(obj) &&
    !R.has(obj.id, state.selected) &&
    !drawn.has(obj.id) &&
    (!row.isWeightedRandom || choiceWeight(obj) > 0) &&
    buildConditions(obj)(activeIds, points) &&
    ((!hasProtected && counterPointType(lookup, obj) === null) ||
      applySelection(lookup, state, obj.id, true) !== null);
}

function pick(row: ProjectRow, candidates: ProjectObj[], rng: Rng): ProjectObj {
  if (!row.isWeightedRandom) {
    return candidates[Math.floor(rng() * candidates.length)];
  }

  let remaining = rng() * R.sum(candidates.map(choiceWeight));
  for (const obj of candidates) {
    remaining -= choiceWeight(obj);
    if (remaining < 0) return obj;
  }
  return candidates[candidates.length - 1];
}

function roll(
  lookup: ProjectLookup,
  row: ProjectRow,
  state: BuildState,
  rng: Rng,
): BuildState {
  let next = state;
  const drawn = new Set<string>();

  for (let i = 0; i < drawCount(row); i++) {
    const candidates = row.objects.filter(drawable(lookup, row, next, drawn));
    if (candidates.length === 0) break;

    const obj = pick(row, candidates, rng);
    drawn.add(obj.id);
    next = applySelection(lookup, next, obj.id, true) ?? next;
  }

  return next;
}

export function isButtonDisabled(
  lookup: ProjectLookup,
  row: ProjectRow,
  state: BuildState,
): boolean {
  if (
    row.onlyIfNoChoices &&
    row.objects.some((obj) => R.has(obj.id, state.selected))
  ) {
    return true;
  }

  switch (buttonKind(row)) {
    case 'points':
      return !lookup.pointTypes.some((pt) => pt.id === row.pointTypeRandom);
    case 'variable':
      // An id that names a choice is that choice, never a variable.
      return (
        !row.buttonId ||
        !!lookup.getObject(row.buttonId) ||
        (!row.buttonType && state.variables.includes(row.buttonId))
      );
    case 'roll':
      // `some` stops at the first candidate: this runs on every change.
      return (
        drawCount(row) === 0 ||
        !row.objects.some(drawable(lookup, row, state, new Set()))
      );
  }
}

export function pressButton(
  lookup: ProjectLookup,
  row: ProjectRow,
  state: BuildState,
  rng: Rng = Math.random,
): BuildState {
  if (isButtonDisabled(lookup, row, state)) return state;

  switch (buttonKind(row)) {
    case 'points': {
      const [min, max] = rollRange(row);
      const amount = min + Math.floor(rng() * (max - min + 1));
      return applyButtonState(lookup, state.selected, {
        variables: state.variables,
        amounts: { ...state.amounts, [row.id]: amount },
      });
    }
    case 'variable': {
      const id = row.buttonId!;
      return applyButtonState(lookup, state.selected, {
        variables: state.variables.includes(id)
          ? R.without([id], state.variables)
          : [...state.variables, id],
        amounts: state.amounts,
      });
    }
    case 'roll':
      return roll(lookup, row, state, rng);
  }
}
