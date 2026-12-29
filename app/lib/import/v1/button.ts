import type { ImportContext } from '~/lib/import/v1/context';
import type { ProjectRow } from '~/lib/types/v1';
import { createId } from '~/lib/types/v2/id';
import type { ButtonObject } from '~/lib/types/v2/objects';
import { ObjectType } from '~/lib/types/v2/objects/base';
import {
  type ComponentMap,
  ComponentType,
} from '~/lib/types/v2/objects/components/choice';
import {
  ConditionMode,
  ConditionType,
  type ObjectCondition,
  type RequirementTerm,
} from '~/lib/types/v2/objects/components/condition';
import { buttonKind, drawCount, rollRange } from '~/lib/viewer/buttons/rules';

/** The button of a V1 button row, if it can do anything. */
export function convertButton(
  ctx: ImportContext,
  row: ProjectRow,
): ButtonObject | null {
  if (!row.isButtonRow) return null;

  const action = convertAction(ctx, row);
  if (action === null) {
    ctx.warn({
      code: 'inert-button',
      objectId: ctx.ids.of(row),
      message: `The button of "${row.title}" does nothing as set up, and was left out.`,
    });
    return null;
  }

  const requirements = convertRequirements(ctx, row);

  return {
    id: createId(ObjectType.button),
    type: ObjectType.button,
    name: row.buttonText || 'Button',
    header: { title: ctx.text(row.buttonText ?? '') },
    components: {
      ...action,
      ...(requirements.length > 0
        ? {
            [ComponentType.Requirements]: {
              type: ComponentType.Requirements,
              mode: ConditionMode.all,
              requirements,
            },
          }
        : {}),
    },
  };
}

function convertAction(
  ctx: ImportContext,
  row: ProjectRow,
): ComponentMap | null {
  switch (buttonKind(row)) {
    case 'roll': {
      const count = drawCount(row);
      if (count === 0) return null;

      return {
        [ComponentType.Draw]: {
          type: ComponentType.Draw,
          count,
          ...(row.isWeightedRandom ? { weighted: true } : {}),
        },
      };
    }
    case 'points': {
      const scoreId = ctx.ids.ref('score', row.pointTypeRandom ?? '');
      if (scoreId === undefined) return null;

      const [min, max] = rollRange(row);
      return {
        [ComponentType.RollScore]: {
          type: ComponentType.RollScore,
          scoreId,
          min,
          max,
        },
      };
    }
    case 'variable': {
      // An ID that names a choice is that choice, never a variable.
      const variableId = ctx.ids.ref('variable', row.buttonId ?? '');
      if (variableId === undefined) return null;

      return {
        [ComponentType.Toggle]: { type: ComponentType.Toggle, variableId },
      };
    }
  }
}

/** Hidden entries that disable the button when V1 would. */
function convertRequirements(
  ctx: ImportContext,
  row: ProjectRow,
): ObjectCondition[] {
  const entry = (
    type: ConditionType,
    mode: ConditionMode,
    term: RequirementTerm,
  ): ObjectCondition => ({
    id: createId(),
    type,
    mode,
    terms: [term],
    hidden: true,
  });
  const requirements: ObjectCondition[] = [];

  if (row.onlyIfNoChoices) {
    requirements.push(
      entry(ConditionType.required, ConditionMode.all, {
        compare: [{ count: ctx.ids.of(row) }, '==', 0],
      }),
    );
  }

  const variableId = ctx.ids.ref('variable', row.buttonId ?? '');
  // Without `buttonType` the variable can be set, but never unset.
  if (buttonKind(row) === 'variable' && !row.buttonType && variableId) {
    requirements.push(
      entry(ConditionType.incompatible, ConditionMode.any, {
        isSet: variableId,
      }),
    );
  }

  return requirements;
}
