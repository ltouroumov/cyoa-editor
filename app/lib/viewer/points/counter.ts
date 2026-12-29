/**
 * Legacy multiple choices with `isMultipleUseVariable` off count their picks in
 * a point type. The total is derived from the picks rather than stored.
 *
 * A choice that also scores on that point type is not counted there: projects
 * leave ordinary choices in this mode, pointing at the currency they cost.
 */
import type { ProjectObj } from '~/lib/types/v1';
import type { ProjectLookup, Selections } from '~/lib/types/viewer/selection';

export function counterPointType(
  lookup: Pick<ProjectLookup, 'pointTypes'>,
  obj: ProjectObj,
): string | null {
  if (!obj.isSelectableMultiple || obj.isMultipleUseVariable) return null;
  const id = obj.multipleScoreId;
  if (obj.scores.some((score) => score.id === id)) return null;
  return lookup.pointTypes.some((pt) => pt.id === id) ? id : null;
}

/** Pick counts summed per point type. */
export function counterSums(
  lookup: ProjectLookup,
  selected: Selections,
): Record<string, number> {
  const sums: Record<string, number> = {};
  for (const [objId, count] of Object.entries(selected)) {
    const obj = lookup.getObject(objId);
    const pointTypeId = obj ? counterPointType(lookup, obj) : null;
    if (pointTypeId !== null) {
      sums[pointTypeId] = (sums[pointTypeId] ?? 0) + count;
    }
  }
  return sums;
}
