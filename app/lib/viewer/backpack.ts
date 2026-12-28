import {
  assoc,
  chain,
  clone,
  filter,
  groupBy,
  head,
  keys,
  map,
  prop,
  reduce,
  sortWith,
  toPairs,
} from 'ramda';

import type { ProjectRow } from '~/lib/types/v1';
import type { PackRow, PackRowChoice } from '~/lib/types/viewer/backpack';
import type {
  ButtonState,
  IndexMapT,
  ProjectLookup,
  Selections,
} from '~/lib/types/viewer/selection';
import { isAddonEnabled } from '~/lib/viewer/addons';
import { computeSelectionScores } from '~/lib/viewer/points/totals';

type PackInput = {
  lookup: ProjectLookup;
  backpack: ProjectRow[];
  indexMap: IndexMapT;
  selected: Selections;
  points: Record<string, number>;
  buttons?: ButtonState;
};

/** Groups the selected choices under the backpack rows that list them. */
export function groupPackRows({
  lookup,
  backpack,
  indexMap,
  selected,
  points,
  buttons,
}: PackInput): PackRow[] {
  const _indexMap = indexMap;
  const _selected = clone(selected);
  const activeIds = [
    ...(keys(selected) as string[]),
    ...(buttons?.variables ?? []),
  ];

  const cmp = (a: number, b: number): number => {
    return a === b ? 0 : a > b ? 1 : -1;
  };
  const cmpRowIndex = (itemA: PackRowChoice, itemB: PackRowChoice) => {
    const idxA = _indexMap[itemA.row.id].index;
    const idxB = _indexMap[itemB.row.id].index;
    return cmp(idxA, idxB);
  };
  const cmpObjIndex = (itemA: PackRowChoice, itemB: PackRowChoice) => {
    const idxA = _indexMap[itemA.row.id].objects[itemA.obj.id];
    const idxB = _indexMap[itemB.row.id].objects[itemB.obj.id];
    return cmp(idxA, idxB);
  };

  const selectedChoices = map(([id, count]): PackRowChoice => {
    const obj = lookup.getObject(id);

    const activeAddons = filter(
      (addon) => isAddonEnabled(addon, activeIds, points),
      obj.addons,
    );

    return {
      obj: obj,
      row: lookup.getRow(lookup.getObjectRow(id)),
      addons: activeAddons,
      count,
    };
  }, toPairs(_selected));

  const choicesByGroup: Partial<Record<string, PackRowChoice[]>> = groupBy(
    ({ obj, row }) => head(obj.groups)?.id ?? row.resultGroupId,
    selectedChoices,
  );

  return chain((row: ProjectRow): PackRow[] => {
    if (row.resultGroupId in choicesByGroup) {
      const choicesInGroup = choicesByGroup[row.resultGroupId] ?? [];
      const selectedInGroup: Selections = reduce(
        (acc: Selections, prc: PackRowChoice): Selections => {
          const key = prc.obj.id;
          return assoc(key, prop(key, _selected), acc);
        },
        {},
        choicesInGroup,
      );
      const groupScores = computeSelectionScores(
        lookup,
        selectedInGroup,
        _selected,
        buttons,
      );
      const entry: PackRow = {
        packRow: row,
        choices: sortWith([cmpRowIndex, cmpObjIndex], choicesInGroup),
        scores: groupScores,
      };
      return [entry];
    } else {
      return [];
    }
  }, backpack);
}
