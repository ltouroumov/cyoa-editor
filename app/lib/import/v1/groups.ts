import type { ImportContext } from '~/lib/import/v1/context';
import { groupIds } from '~/lib/import/v1/ids';
import { variableIds, variableLabel } from '~/lib/viewer/buttons/rules';

export function convertGroups({ legacy, data, ids }: ImportContext): void {
  const declared = legacy.groups.filter((group) => group.id !== '');
  const add = (id: string, name: string) => {
    data.content.groups[id] = { id, name };
  };

  for (const group of declared) add(ids.of(group), group.name || group.id);
  for (const id of groupIds(legacy)) {
    if (!declared.some((group) => group.id === id)) {
      add(ids.ref('group', id)!, id);
    }
  }
}

export function convertVariables({ legacy, data, ids }: ImportContext): void {
  for (const v1Id of variableIds(legacy)) {
    const id = ids.ref('variable', v1Id)!;
    data.content.variables[id] = {
      id,
      name: variableLabel(legacy.rows, v1Id) || v1Id,
      default: Boolean(
        legacy.variables?.find((variable) => variable.id === v1Id)?.isTrue,
      ),
    };
  }
}
