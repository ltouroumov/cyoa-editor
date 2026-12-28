import * as R from 'ramda';

import type { BuildState, ProjectLookup } from '~/lib/types/viewer/selection';
import { isUnclickable } from '~/lib/viewer/choiceView';
import { buildConditions } from '~/lib/viewer/conditions';
import { computePointTotals } from '~/lib/viewer/points/totals';
import { applySelection } from '~/lib/viewer/selection/select';

export const meetsRequirements = (
  lookup: ProjectLookup,
  current: BuildState,
  objId: string,
): boolean =>
  buildConditions(lookup.getObject(objId))(
    [...Object.keys(current.selected), ...current.variables],
    computePointTotals(lookup, current.selected, current),
  );

/**
 * The build after adding a picture selects its choice, or `null` when the
 * selection stays as it is. Adding a picture never takes anything away.
 */
export function selectForPicture(
  lookup: ProjectLookup,
  current: BuildState,
  objId: string,
): BuildState | null {
  const obj = lookup.getObject(objId);
  if (
    R.has(objId, current.selected) ||
    isUnclickable(obj) ||
    obj.cleanACtivatedOnSelect ||
    lookup.getRow(lookup.getObjectRow(objId)).isInfoRow ||
    !meetsRequirements(lookup, current, objId)
  )
    return null;

  const next = applySelection(lookup, current, objId, true);
  if (!next || !R.has(objId, next.selected)) return null;

  const keeps =
    Object.keys(current.selected).every(
      (id) => (next.selected[id] ?? 0) >= current.selected[id],
    ) &&
    R.equals(current.variables, next.variables) &&
    R.equals(current.amounts, next.amounts);
  return keeps ? next : null;
}
