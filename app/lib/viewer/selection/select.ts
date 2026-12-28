import * as R from 'ramda';

import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import type {
  BuildState,
  ButtonState,
  ProjectLookup,
  Selections,
} from '~/lib/types/viewer/selection';
import { emptyButtonState } from '~/lib/viewer/buttons/rules';
import { buildConditions } from '~/lib/viewer/conditions';
import { violatesBelowZero } from '~/lib/viewer/points/belowZero';
import { counterPointType } from '~/lib/viewer/points/counter';
import { computePointTotals } from '~/lib/viewer/points/totals';
import { resolveDeactivateTargets } from '~/lib/viewer/selection/deactivate';
import { resolveRowDeselectIds } from '~/lib/viewer/selection/rowDeselect';

type Transform = (sel: Selections) => Selections;

// Add or remove an object from the selection
const addOrRemove = (objId: string, addToSelected: boolean, count?: number) => {
  if (addToSelected) {
    return R.assoc(objId, count ?? 1);
  } else {
    return R.dissoc(objId);
  }
};

const addOrRemoveAll =
  (objIds: string[], addToSelected: boolean): Transform =>
  (sel: Selections) =>
    R.reduceRight(
      (id, acc) => addOrRemove(id, addToSelected)(acc),
      sel,
      objIds,
    );

const addActivateOtherChoice = (
  obj: ProjectObj,
  addToSelected: boolean,
): Transform => {
  if (!obj.activateOtherChoice) {
    return R.identity;
  } else {
    const choices = R.split(',', obj.activateThisChoice);
    return addOrRemoveAll(choices, addToSelected);
  }
};

const addDeactivateOtherChoice = (
  lookup: ProjectLookup,
  obj: ProjectObj,
  addToSelected: boolean,
): Transform => {
  // Skip if the object is being de-selected
  if (!obj.deactivateOtherChoice || !addToSelected) {
    return R.identity;
  } else {
    const tokens = R.split(',', obj.deactivateThisChoice);
    const groupIds = new Set(R.map(R.prop('id'), lookup.groups));
    // A token may be a choice id, a row resultGroupId, or a group id
    const choices = resolveDeactivateTargets(lookup.rows, groupIds, tokens);
    return addOrRemoveAll(choices, false);
  }
};

const clearIncompatibleChoices =
  (lookup: ProjectLookup, buttons: ButtonState): Transform =>
  (sel: Selections) => {
    let sel0 = R.clone(sel);
    let sel1 = R.clone(sel);

    // Required to handle transitive dependencies
    // TODO: Use graph traversal instead
    let changed = true;
    let depth = 0;
    while (changed && depth < 10) {
      // What requirements see: the choices left, plus the active variables.
      const sel0Ids = [...R.keys(sel0), ...buttons.variables];
      const sel0Points = computePointTotals(lookup, sel0, buttons);

      // Drop choices whose own `requireds` no longer hold.
      const objectPruned = R.pickBy((_, objectId): boolean => {
        const object = lookup.getObject(objectId);
        const pred = buildConditions(object);
        return pred(sel0Ids, sel0Points);
      }, sel0);

      // Drop every choice belonging to a `deselectChoices` row whose own
      // requireds no longer hold, evaluated against the same
      // pre-iteration snapshot as the object prune above.
      const rowDeselectIds = resolveRowDeselectIds(
        lookup.rows,
        sel0Ids,
        sel0Points,
      );
      sel1 = R.pickBy(
        (_, objectId) => !rowDeselectIds.includes(objectId),
        objectPruned,
      );

      const diff = R.symmetricDifference(R.keys(sel1), R.keys(sel0));
      changed = R.isNotEmpty(diff);
      sel0 = R.clone(sel1);
      depth++;
    }

    return sel1;
  };

const enforceRowLimits =
  (lookup: ProjectLookup, addedIds: string[]): Transform =>
  (sel: Selections) => {
    // Compute which rows had a modified limit based on the selected items
    const rowDeltas: Record<string, number> = R.pipe(
      R.toPairs,
      R.reduceRight(([objectId, count]: [string, number], acc) => {
        const obj: ProjectObj = lookup.getObject(objectId);
        if (obj.addToAllowChoice) {
          const path = [obj.idOfAllowChoice];
          const delta = R.pipe(
            R.pathOr(0, path),
            // Multiply the allowed choices by the number of times the choice is selected
            R.add(obj.numbAddToAllowChoice * count),
          )(acc);
          return R.assocPath(path, delta, acc);
        } else {
          return acc;
        }
      }, {}),
    )(sel);

    const removeObjIds: string[] = R.pipe(
      // Extract only the IDs since we don't care about the quantity
      R.keys,
      R.filter((key) => typeof key === 'string'),
      // Group by rowId
      R.groupBy((objId: string): string => lookup.getObjectRow(objId)),
      // Only check rows that had items added
      // (by comparing the intersection with the added set)
      R.pickBy((val: string[]) => {
        return !R.isEmpty(R.intersection(val, addedIds));
      }),
      // Check the limit for each row and return the set of IDs to remove
      R.mapObjIndexed(
        (selectedObjIds: string[] | undefined, rowId: string): string[] => {
          if (!selectedObjIds) return [];

          const row: ProjectRow = lookup.getRow(rowId);
          const selectedObjList: string[] = R.filter(
            (objId) => !lookup.getObject(objId)?.isSelectableMultiple,
            selectedObjIds,
          );

          // Get the delta (if any) and ensure that the value cannot go below 0
          const delta: number = R.propOr(0, row.id, rowDeltas);
          const allowedChoices = Math.max(row.allowedChoices + delta, 0);

          if (allowedChoices > 0) {
            // If the number of selected objects from the same row is equal to or greater than allowedChoices,
            // deselect the oldest objects
            const amountToRemove = selectedObjList.length - allowedChoices;
            if (amountToRemove > 0) {
              // Exclude the newly added choices from the possible items to remove
              const canRemoveIds = R.difference(selectedObjList, addedIds);
              return R.slice(0, amountToRemove, canRemoveIds);
            }
          }
          return [];
        },
      ),
      R.values,
      R.flatten,
    )(sel);

    return addOrRemoveAll(removeObjIds, false)(sel);
  };

/**
 * The limits of a multiple choice. Projects may leave them out or hold garbage,
 * which must not reach the count: there is then no upper limit, and the lower
 * one is zero.
 */
export function amountBounds(obj: ProjectObj): { min: number; max: number } {
  const read = (value: unknown, fallback: number): number => {
    const parsed = Number.parseInt(String(value));
    return Number.isNaN(parsed) ? fallback : parsed;
  };
  return {
    min: read(obj.numMultipleTimesMinus, 0),
    max: read(obj.numMultipleTimesPluss, Infinity),
  };
}

// Builds saved while a bad limit could reach the count may hold `NaN`
const repairCounts = (selections: Selections): Selections =>
  R.map((count) => (Number.isFinite(count) ? count : 1), selections);

export const incrementAmount = (
  obj: ProjectObj,
  current: number,
  by: number,
): number => Math.min(current + by, amountBounds(obj).max);

export const decrementAmount = (
  obj: ProjectObj,
  current: number,
  by: number,
): number => Math.max(current - by, amountBounds(obj).min);

/** A choice's pick count after adding `by`, which is negative to remove. */
export function nextAmount(
  lookup: ProjectLookup,
  state: BuildState,
  obj: ProjectObj,
  by: number,
): number {
  const current = state.selected[obj.id] ?? 0;
  const pointTypeId = counterPointType(lookup, obj);
  if (pointTypeId === null) {
    return by > 0
      ? incrementAmount(obj, current, by)
      : decrementAmount(obj, current, -by);
  }

  // The limits of a counted choice apply to its point type, which other
  // choices may share
  const total = computePointTotals(lookup, state.selected, state)[pointTypeId];
  const room =
    by > 0 ? amountBounds(obj).max - total : total - amountBounds(obj).min;
  return current + Math.sign(by) * Math.max(Math.min(Math.abs(by), room), 0);
}

/** Whether there is no room left to pick a counted choice. */
function counterIsFull(
  lookup: ProjectLookup,
  selected: Selections,
  buttons: ButtonState,
  obj: ProjectObj,
): boolean {
  const pointTypeId = counterPointType(lookup, obj);
  return (
    pointTypeId !== null &&
    computePointTotals(lookup, R.omit([obj.id], selected), buttons)[
      pointTypeId
    ] >= amountBounds(obj).max
  );
}

/**
 * The build that results from selecting or deselecting choices, or `null` when
 * the change is blocked by a point type that must not go below zero, or by a
 * counter that is full.
 */
export function applySelection(
  lookup: ProjectLookup,
  current: BuildState,
  target: string | Selections,
  isSelected: boolean,
  clearChoices: boolean = false,
): BuildState | null {
  const oldSelected: Selections = clearChoices ? {} : R.clone(current.selected);
  let buttons: ButtonState = {
    variables: current.variables,
    amounts: current.amounts,
  };

  // Compute the set of new selections
  let newSelected0: Selections;
  if (typeof target === 'object') {
    // Add or remove all the provided objects
    const validSelections = R.filter(
      ([objId, _count]) => R.isNotNil(lookup.getObject(objId)),
      R.toPairs(repairCounts(target)),
    );
    const newSelected_ = R.reduce(
      (acc, [objId, count]) => {
        const obj = lookup.getObject(objId);
        return R.pipe(
          addOrRemove(objId, isSelected, count),
          addActivateOtherChoice(obj, isSelected),
          addDeactivateOtherChoice(lookup, obj, isSelected),
        )(acc);
      },
      oldSelected,
      validSelections,
    );
    // Apply incompatibility rules after the objects are selected
    newSelected0 = clearIncompatibleChoices(lookup, buttons)(newSelected_);
  } else {
    const obj = lookup.getObject(target);
    // Legacy `cleanACtivatedOnSelect`: selecting a flagged choice wipes every
    // selection, variable and rolled amount first, then this choice (and its
    // `activateOtherChoice` targets) is re-added on top. Runs on interactive
    // select only.
    const cleans = isSelected && !!obj?.cleanACtivatedOnSelect;
    if (cleans) buttons = emptyButtonState();
    const base: Selections = cleans ? {} : oldSelected;
    newSelected0 = R.pipe(
      // Add or remove the objectId to the selection array
      addOrRemove(target, isSelected),
      // Toggle the choices that depend on this object
      addActivateOtherChoice(obj, isSelected),
      // Disable the choices that depend on this object
      addDeactivateOtherChoice(lookup, obj, isSelected),
      // Remove incompatible objects
      clearIncompatibleChoices(lookup, buttons),
    )(base);
  }

  // Compute which elements were added (if any)
  const addedIds = R.difference(R.keys(newSelected0), R.keys(oldSelected));
  const newSelected =
    addedIds.length > 0
      ? enforceRowLimits(lookup, addedIds)(newSelected0)
      : newSelected0;

  // Legacy `checkPoints` parity: block an interactive select that would drive
  // a point type flagged `belowZeroNotAllowed` below zero. Bulk selection
  // (build/code import) bypasses this, matching the legacy viewer.
  if (
    typeof target === 'string' &&
    isSelected &&
    violatesBelowZero(
      lookup.pointTypes,
      computePointTotals(lookup, newSelected, buttons),
    )
  ) {
    return null;
  }

  if (
    typeof target === 'string' &&
    addedIds.includes(target) &&
    counterIsFull(lookup, newSelected, buttons, lookup.getObject(target))
  ) {
    return null;
  }

  return { selected: newSelected, ...buttons };
}

/**
 * The build after the buttons change: choices whose requirements no longer hold
 * are dropped. Row limits are unaffected, and nothing is blocked.
 */
export function applyButtonState(
  lookup: ProjectLookup,
  selected: Selections,
  next: ButtonState,
): BuildState {
  return {
    selected: clearIncompatibleChoices(lookup, next)(selected),
    variables: next.variables,
    amounts: next.amounts,
  };
}
