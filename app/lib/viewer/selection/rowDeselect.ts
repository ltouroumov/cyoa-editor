import * as R from 'ramda';

import type { ProjectRow } from '~/lib/types/v1';
import { buildConditions } from '~/lib/viewer/conditions';
import type { PointTotals } from '~/lib/viewer/conditions';

/**
 * Rows flagged `deselectChoices` auto-deselect every one of their own
 * currently-selected choices once the row's own `requireds` stop being met.
 * Mirrors the legacy iCYOA viewer's per-render `checkIfDeselect`
 * (`imageCyoaViewer/Row.vue`), but evaluated as a pure pass over a snapshot
 * selection so it folds into `clearIncompatibleChoices`'s existing
 * fixed-point loop for transitive cascades, instead of legacy's per-render
 * side-effecting hack.
 */
export const resolveRowDeselectIds = (
  rows: ProjectRow[],
  selectedIds: string[],
  points: PointTotals,
): string[] =>
  R.chain((row: ProjectRow): string[] => {
    if (!row.deselectChoices) return [];

    const rowOk = buildConditions(row)(selectedIds, points);
    if (rowOk) return [];

    const objIds = R.map(R.prop('id'), row.objects);
    return R.intersection(objIds, selectedIds);
  }, rows);
