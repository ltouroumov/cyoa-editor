import { BACKPACK_PAGE_ID } from '~/lib/editor/defaults';
import type { ImportContext } from '~/lib/import/v1/context';
import { convertRow } from '~/lib/import/v1/row';
import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import { ObjectType } from '~/lib/types/v2/objects/base';
import { ComponentType } from '~/lib/types/v2/objects/components/choice';
import { num } from '~/lib/viewer/style/values';

/** Builds the backpack page from the V1 backpack rows. */
export function convertBackpack(ctx: ImportContext): void {
  const { legacy, data } = ctx;

  data.content.objects[BACKPACK_PAGE_ID] = {
    id: BACKPACK_PAGE_ID,
    type: ObjectType.page,
    name: 'Backpack',
    pageType: 'backpack',
    requirements: {},
  };
  const children = legacy.backpack.map((row) => ({ id: addRow(ctx, row) }));
  data.content.children[BACKPACK_PAGE_ID] = children;

  const width = num(legacy.styling, 'backPackWidth');
  if (width !== undefined && width > 0) data.config.backpack.width = width;

  warnDuplicates(ctx);
}

function addRow(ctx: ImportContext, row: ProjectRow): string {
  const { data, warn } = ctx;
  const converted = convertRow(ctx, row, 'backpack');
  const groupId = ctx.ids.ref('group', row.resultGroupId);

  converted.components[ComponentType.BackpackView] = {
    type: ComponentType.BackpackView,
    ...(groupId ? { groupIds: [groupId] } : { ungrouped: true }),
    showScores: true,
    hideWhenEmpty: true,
  };
  data.content.objects[converted.id] = converted;
  data.content.children[converted.id] = [];

  if (row.objects.length > 0) {
    warn({
      code: 'backpack-choices',
      objectId: converted.id,
      message: `The backpack row "${row.title}" has choices of its own. V1 never shows them, and they were left out.`,
    });
  }
  if (converted.requirements.display) {
    warn({
      code: 'backpack-condition',
      objectId: converted.id,
      message: `The backpack row "${row.title}" has requirements. V1 ignores them; they now hide the row.`,
    });
  }

  return converted.id;
}

/**
 * V1 lists a choice under its first group, or its row's group if it has none.
 * V2 lists it under every one of them.
 */
function warnDuplicates({ legacy, ids, warn }: ImportContext): void {
  const listing = (groups: Set<string>) =>
    legacy.backpack.filter((row) =>
      groups.size === 0
        ? row.resultGroupId === ''
        : groups.has(row.resultGroupId),
    ).length;

  for (const row of legacy.rows) {
    for (const obj of row.objects) {
      const before = listing(new Set(v1Group(obj, row)));
      const after = listing(new Set(allGroups(obj, row)));
      if (after <= before) continue;

      warn({
        code: 'backpack-duplicate',
        objectId: ids.of(obj),
        message: `"${obj.title}" is in several groups, and is now listed in ${after} backpack rows.`,
      });
    }
  }
}

const allGroups = (obj: ProjectObj, row: ProjectRow): string[] =>
  [...obj.groups.map((group) => group.id), row.resultGroupId].filter(
    (id) => id !== '',
  );

const v1Group = (obj: ProjectObj, row: ProjectRow): string[] => {
  const id = obj.groups[0]?.id ?? row.resultGroupId;
  return id === '' ? [] : [id];
};
