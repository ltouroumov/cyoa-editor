/**
 * Legacy multiple choices with `isMultipleUseVariable` off count their picks in
 * a point type. The total is derived from the picks rather than stored.
 */
import type { ProjectObj } from '~/lib/types/v1';
import type { ProjectLookup, Selections } from '~/lib/types/viewer/selection';

export function counterPointType(
  lookup: ProjectLookup,
  obj: ProjectObj,
): string | null {
  if (!obj.isSelectableMultiple || obj.isMultipleUseVariable) return null;
  const id = obj.multipleScoreId;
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
