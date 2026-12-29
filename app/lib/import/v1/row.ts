import { toConditionTerm } from '~/lib/import/condition';
import type { ImportContext } from '~/lib/import/v1/context';
import { RowLayouts, classToWidth, itemAlign } from '~/lib/import/v1/layout';
import { convertRowStyles } from '~/lib/import/v1/style';
import type { ProjectRow } from '~/lib/types/v1';
import type { ChildObject, RowObject } from '~/lib/types/v2/objects';
import { ObjectType } from '~/lib/types/v2/objects/base';
import {
  type ComponentMap,
  ComponentType,
} from '~/lib/types/v2/objects/components/choice';
import type { RowHeader } from '~/lib/types/v2/objects/components/header';
import type { RowRequirements } from '~/lib/types/v2/objects/row';

type RowKind = 'row' | 'backpack';

export function convertRow(
  ctx: ImportContext,
  row: ProjectRow,
  kind: RowKind,
): RowObject {
  const converted: RowObject = {
    id: ctx.ids.of(row),
    type: ObjectType.row,
    name: row.title,
    header: convertHeader(ctx, row),
    layout: {
      itemAlign: itemAlign(row.rowJustify),
      itemWidth: classToWidth(row.objectWidth) ?? 60,
      ...(row.choicesShareTemplate ? { uniformItems: true } : {}),
      ...(row.textIsRemoved ? { hideItemText: true } : {}),
    },
    requirements: convertRequirements(ctx, row),
    // The backpack converter adds the view of a backpack row.
    components: kind === 'row' ? convertComponents(ctx, row) : {},
  };

  if (row.isPrivateStyling && row.styling) {
    converted.styles = ctx.addStyles(
      convertRowStyles(row.styling, row.title, ctx.legacy.styling),
    );
  }

  return converted;
}

/** Where a row sits on its page. */
export function rowPlacement(ctx: ImportContext, row: ProjectRow): ChildObject {
  const id = ctx.ids.of(row);
  return row.width === true ? { id, layout: { width: 30 } } : { id };
}

function convertHeader(ctx: ImportContext, row: ProjectRow): RowHeader {
  const header: RowHeader = { title: ctx.text(row.title) };
  if (row.titleText) header.text = ctx.text(row.titleText);

  const layout = RowLayouts[row.template ?? ''];
  if (layout) header.layout = layout;

  const image = ctx.addImage(row, row.title);
  if (image) header.image = image;

  // The editor's form shows the text and image of extended headers only.
  if (header.text || header.image) header.isExtended = true;

  return header;
}

function convertRequirements(
  ctx: ImportContext,
  row: ProjectRow,
): RowRequirements {
  const requirements: RowRequirements = {};

  if (row.isInfoRow) requirements.allowedChoices = false;
  // V1 writes "no limit" as 0.
  else if (row.allowedChoices > 0) {
    requirements.allowedChoices = row.allowedChoices;
  }

  const display = toConditionTerm(row.requireds, ctx.refs);
  if (display) {
    requirements.display = display;
    if (row.deselectChoices) requirements.choices = display;
  }

  return requirements;
}

function convertComponents(ctx: ImportContext, row: ProjectRow): ComponentMap {
  const groupId = ctx.ids.ref('group', row.resultGroupId);

  // On an ordinary row the group is what its choices belong to; on a result
  // row it is what the row lists.
  if (!row.isResultRow) {
    return groupId
      ? {
          [ComponentType.Groups]: {
            type: ComponentType.Groups,
            groupIds: [groupId],
          },
        }
      : {};
  }

  if (row.objects.length > 0) {
    ctx.warn({
      code: 'result-row-choices',
      objectId: ctx.ids.of(row),
      message: `The result row "${row.title}" has choices of its own. V1 never shows them; they are now ordinary choices of the row.`,
    });
  }

  return {
    [ComponentType.BackpackView]: {
      type: ComponentType.BackpackView,
      ...(groupId ? { groupIds: [groupId] } : {}),
      ...(row.resultShowRowTitle ? { showRowTitles: true } : {}),
    },
  };
}
