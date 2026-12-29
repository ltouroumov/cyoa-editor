/** What picking a V1 choice does to the rest of the project. */
import { uniq } from 'ramda';

import type { ImportContext } from '~/lib/import/v1/context';
import type { ProjectObj } from '~/lib/types/v1';
import type { ChoiceObject } from '~/lib/types/v2/objects';
import { ObjectType } from '~/lib/types/v2/objects/base';
import {
  type ComponentMap,
  ComponentType,
  type ScoreFactor,
} from '~/lib/types/v2/objects/components/choice';
import {
  type MultiplyFactor,
  collectPointMutators,
} from '~/lib/viewer/points/pointMutators';

const tokens = (list: string | undefined): string[] =>
  (list ?? '')
    .split(',')
    .map((token) => token.trim())
    .filter((token) => token !== '');

export function convertEffects(
  ctx: ImportContext,
  obj: ProjectObj,
): ComponentMap {
  const objectId = ctx.ids.of(obj);
  const missing = new Set<string>();
  /** The IDs a V1 reference means, noting one that means nothing. */
  const resolve = (v1Id: string, ...ids: (string | undefined)[]): string[] => {
    const found = ids.filter((id) => id !== undefined);
    if (found.length === 0) missing.add(v1Id);
    return found;
  };
  const components: ComponentMap = {};

  if (obj.activateOtherChoice) {
    const targets = uniq(
      tokens(obj.activateThisChoice).flatMap((token) =>
        resolve(token, ctx.ids.ref('choice', token)),
      ),
    );
    if (targets.length > 0) {
      components[ComponentType.Grants] = {
        type: ComponentType.Grants,
        targets,
      };
    }
  }

  if (obj.deactivateOtherChoice) {
    // A token can name a choice and a group at once, and then means both.
    const targets = uniq(
      tokens(obj.deactivateThisChoice).flatMap((token) =>
        resolve(
          token,
          ctx.ids.ref('choice', token),
          ctx.ids.ref('group', token),
        ),
      ),
    );
    if (targets.length > 0) {
      components[ComponentType.Excludes] = {
        type: ComponentType.Excludes,
        targets,
      };
    }
  }

  const add = Number(obj.numbAddToAllowChoice) || 0;
  if (obj.addToAllowChoice && obj.idOfAllowChoice && add !== 0) {
    const limits = resolve(
      obj.idOfAllowChoice,
      ctx.ids.ref('row', obj.idOfAllowChoice),
    ).map((rowId) => ({ rowId, add }));
    if (limits.length > 0) {
      components[ComponentType.AdjustLimit] = {
        type: ComponentType.AdjustLimit,
        limits,
      };
    }
  }

  const factors: ScoreFactor[] = [];
  const mutators = collectPointMutators([obj.id], () => obj);
  for (const [target, { multipliers, dividers }] of Object.entries(mutators)) {
    const [scoreId] = resolve(target, ctx.ids.ref('score', target));
    if (scoreId === undefined) continue;

    const by = (factor: MultiplyFactor): ScoreFactor['by'][] =>
      factor.kind === 'const'
        ? [factor.value]
        : resolve(
            factor.pointTypeId,
            ctx.ids.ref('score', factor.pointTypeId),
          ).map((score) => ({ score }));
    for (const value of multipliers.flatMap(by)) {
      factors.push({ scoreId, op: 'multiply', by: value });
    }
    for (const value of dividers) {
      factors.push({ scoreId, op: 'divide', by: value });
    }
  }
  if (factors.length > 0) {
    components[ComponentType.MultiplyScore] = {
      type: ComponentType.MultiplyScore,
      factors,
    };
  }

  if (missing.size > 0) {
    ctx.warn({
      code: 'missing-reference',
      objectId,
      message: `"${obj.title}" acts on ${[...missing].map((id) => `"${id}"`).join(', ')}, which does not exist. That part was dropped.`,
    });
  }

  if (obj.cleanACtivatedOnSelect) {
    ctx.warn({
      code: 'reset-dropped',
      objectId,
      message: `Picking "${obj.title}" cleared every other choice. It no longer does.`,
    });
  }

  return components;
}

/**
 * V1 applies "deactivate" once, when the choice is picked. An exclusion lasts,
 * which only shows when the other side does not exclude it back.
 */
export function warnLastingExclusions(ctx: ImportContext): void {
  const { objects, children } = ctx.data.content;
  const choices: ChoiceObject[] = [];
  const members = new Map<string, Set<string>>();

  const join = (choiceId: string, groupIds: string[] = []) => {
    for (const groupId of groupIds) {
      if (!members.has(groupId)) members.set(groupId, new Set());
      members.get(groupId)!.add(choiceId);
    }
  };

  for (const object of Object.values(objects)) {
    if (object.type === ObjectType.choice) {
      choices.push(object);
      join(object.id, object.components.groups?.groupIds);
    } else if (object.type === ObjectType.row) {
      // The groups of a row cover all its choices.
      for (const { id } of children[object.id] ?? []) {
        if (objects[id]?.type === ObjectType.choice) {
          join(id, object.components.groups?.groupIds);
        }
      }
    }
  }

  const excluded = new Map(
    choices.map((choice) => {
      const targets = (choice.components.excludes?.targets ?? []).flatMap(
        (target) => [...(members.get(target) ?? []), target],
      );
      return [choice.id, new Set(targets.filter((id) => id !== choice.id))];
    }),
  );

  for (const choice of choices) {
    const oneSided = [...excluded.get(choice.id)!].some((target) => {
      const back = excluded.get(target);
      // A group ID among the targets is no choice, so has nothing to say.
      return back !== undefined && !back.has(choice.id);
    });
    if (oneSided) {
      ctx.warn({
        code: 'lasting-exclusion',
        objectId: choice.id,
        message: `"${choice.name}" deactivated other choices once. It now keeps them from being picked while it is active.`,
      });
    }
  }
}
