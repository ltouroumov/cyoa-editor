import { map } from 'ramda';
import { match } from 'ts-pattern';

import type { ObjAddon, ProjectObj, ProjectRow } from '~/lib/types/v1';
import type {
  SearchResult,
  WorkerSearchResult,
} from '~/lib/types/viewer/search';

type SearchLookups = {
  getRow: (id: string) => ProjectRow;
  getObject: (id: string) => ProjectObj;
  getObjectAddon: (
    objId: string,
    addonId: string | number,
  ) => { index: number; data: ObjAddon } | undefined;
};

/** Attaches the project data to the ids returned by the search worker. */
export function toSearchResults(
  results: WorkerSearchResult[],
  lookups: SearchLookups,
): SearchResult[] {
  return map((result: WorkerSearchResult): SearchResult => {
    return match(result)
      .with({ type: 'object' }, ({ rowId, objId }): SearchResult => {
        const row = lookups.getRow(rowId);
        const obj = lookups.getObject(objId);
        return {
          type: 'object',
          key: objId,
          row: row,
          obj: obj,
        };
      })
      .with({ type: 'addon' }, ({ rowId, objId, addonId }): SearchResult => {
        const row = lookups.getRow(rowId);
        const obj = lookups.getObject(objId);
        const addon = lookups.getObjectAddon(objId, addonId);
        return {
          type: 'addon',
          row: row,
          obj: obj,
          addon: addon!.data,
          index: addon!.index,
          key: `${objId}:${addonId}`,
        };
      })
      .exhaustive();
  }, results);
}
