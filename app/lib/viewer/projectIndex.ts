import * as R from 'ramda';

import type {
  ObjAddon,
  PointType,
  ProjectObj,
  ProjectRow,
} from '~/lib/types/v1';
import type { IndexMapT } from '~/lib/types/viewer/selection';

export const indexRows = (rows: ProjectRow[]): Record<string, ProjectRow> =>
  R.indexBy(R.prop('id'), rows);

export const indexObjects = (rows: ProjectRow[]): Record<string, ProjectObj> =>
  R.indexBy(R.prop('id'), R.chain(R.prop('objects'), rows));

export const indexPointTypes = (
  pointTypes: PointType[],
): Record<string, PointType> => R.indexBy(R.prop('id'), pointTypes);

/** Maps each object id to the id of its row. */
export const mapObjectRows = (rows: ProjectRow[]): Record<string, string> =>
  R.fromPairs(
    R.chain(
      (row: ProjectRow) =>
        R.map(
          (obj: ProjectObj): [string, string] => [obj.id, row.id],
          row.objects,
        ),
      rows,
    ),
  );

export const buildIndexMap = (rows: ProjectRow[]): IndexMapT =>
  R.fromPairs(
    rows.map(
      (
        row: ProjectRow,
        idx0: number,
      ): [string, { index: number; objects: Record<string, number> }] => {
        const objIndexMap = R.fromPairs(
          row.objects.map((obj: ProjectObj, idx1: number): [string, number] => [
            obj.id,
            idx1,
          ]),
        );

        return [row.id, { index: idx0, objects: objIndexMap }];
      },
    ),
  );

export const findAddon = (
  obj: ProjectObj,
  addonId: string | number,
): { index: number; data: ObjAddon } => {
  if (typeof addonId === 'number') {
    return { index: addonId, data: obj.addons[addonId] };
  }

  const index = R.findIndex((addon) => addon.id === addonId, obj.addons);
  return { index, data: obj.addons[index] };
};
