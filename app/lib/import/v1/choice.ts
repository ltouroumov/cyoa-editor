import { isNotNil, uniq } from 'ramda';

import { toConditionTerm } from '~/lib/import/condition';
import type { ImportContext } from '~/lib/import/v1/context';
import { convertEffects } from '~/lib/import/v1/effects';
import { ChoiceLayouts, classToWidth } from '~/lib/import/v1/layout';
import { convertRequirement } from '~/lib/import/v1/requirement';
import { convertScores } from '~/lib/import/v1/scores';
import { convertChoiceStyles } from '~/lib/import/v1/style';
import type { ObjAddon, ProjectObj } from '~/lib/types/v1';
import type {
  AddonObject,
  ChildObject,
  ChoiceObject,
} from '~/lib/types/v2/objects';
import { ObjectType } from '~/lib/types/v2/objects/base';
import {
  type ComponentMap,
  ComponentType,
  type MultiSelectComponent,
  type RequirementsComponent,
} from '~/lib/types/v2/objects/components/choice';
import { ConditionMode } from '~/lib/types/v2/objects/components/condition';
import type { ChoiceHeader } from '~/lib/types/v2/objects/components/header';
import { choiceWeight } from '~/lib/viewer/buttons/rules';
import { isUnclickable } from '~/lib/viewer/choiceView';
import { counterPointType } from '~/lib/viewer/points/counter';
import { amountBounds } from '~/lib/viewer/selection/select';

export function convertChoice(
  ctx: ImportContext,
  obj: ProjectObj,
): ChoiceObject {
  const choice: ChoiceObject = {
    id: ctx.ids.of(obj),
    type: ObjectType.choice,
    name: obj.title,
    header: convertHeader(ctx, obj),
    components: convertComponents(ctx, obj),
  };

  if (obj.isPrivateStyling && obj.styling) {
    choice.styles = ctx.addStyles(
      convertChoiceStyles(obj.styling, obj.title, ctx.legacy.styling),
    );
  }

  return choice;
}

export function convertAddon(ctx: ImportContext, addon: ObjAddon): AddonObject {
  const header: AddonObject['header'] = { title: ctx.text(addon.title) };
  if (addon.text) header.text = ctx.text(addon.text);
  const image = ctx.addImage(addon, addon.title);
  if (image) header.image = image;

  // V1 selects an addon by itself, and shows it on the same condition.
  const components: ComponentMap = {
    [ComponentType.SelectionMode]: {
      type: ComponentType.SelectionMode,
      mode: 'auto',
    },
  };
  const condition = toConditionTerm(addon.requireds, ctx.refs);
  if (condition !== undefined) {
    components[ComponentType.Visibility] = {
      type: ComponentType.Visibility,
      condition,
    };
  }
  const requirements = convertRequirements(ctx, addon.requireds);
  if (requirements !== undefined) {
    components[ComponentType.Requirements] = requirements;
  }

  return {
    id: ctx.ids.of(addon),
    type: ObjectType.addon,
    name: addon.title,
    header,
    components,
  };
}

/** Where a choice sits in its row. */
export function choicePlacement(
  ctx: ImportContext,
  obj: ProjectObj,
): ChildObject {
  const id = ctx.ids.of(obj);
  const width = classToWidth(obj.objectWidth ?? '');
  return width === undefined ? { id } : { id, layout: { width } };
}

function convertHeader(ctx: ImportContext, obj: ProjectObj): ChoiceHeader {
  const header: ChoiceHeader = { title: ctx.text(obj.title) };
  if (obj.text) header.text = ctx.text(obj.text);

  const layout = ChoiceLayouts[obj.template];
  if (layout) header.layout = layout;

  const image = ctx.addImage(obj, obj.title);
  if (image) header.image = image;

  return header;
}

function convertComponents(ctx: ImportContext, obj: ProjectObj): ComponentMap {
  const components: ComponentMap = {};

  const scores = convertScores(obj.scores, ctx.refs, ctx.warn, ctx.ids.of(obj));
  if (scores.length > 0) {
    components[ComponentType.Scores] = { type: ComponentType.Scores, scores };
  }

  const requirements = convertRequirements(ctx, obj.requireds);
  if (requirements !== undefined) {
    components[ComponentType.Requirements] = requirements;
  }

  if (obj.isSelectableMultiple) {
    components[ComponentType.MultiSelect] = convertMultiSelect(ctx, obj);
  }
  if (isUnclickable(obj)) {
    components[ComponentType.DisplayOnly] = {
      type: ComponentType.DisplayOnly,
    };
  }
  if (obj.isImageUpload) {
    components[ComponentType.ImageUpload] = {
      type: ComponentType.ImageUpload,
    };
  }

  const weight = choiceWeight(obj);
  if (obj.randomWeight && weight !== 100) {
    components[ComponentType.DrawWeight] = {
      type: ComponentType.DrawWeight,
      weight,
    };
  }

  const groupIds = uniq(
    obj.groups.map(({ id }) => ctx.ids.ref('group', id)).filter(isNotNil),
  );
  if (groupIds.length > 0) {
    components[ComponentType.Groups] = {
      type: ComponentType.Groups,
      groupIds,
    };
  }

  return { ...components, ...convertEffects(ctx, obj) };
}

function convertRequirements(
  ctx: ImportContext,
  terms: ProjectObj['requireds'],
): RequirementsComponent | undefined {
  const requirements = terms
    .map((term) => convertRequirement(term, ctx.refs, ctx.text))
    .filter(isNotNil);
  if (requirements.length === 0) return undefined;

  return {
    type: ComponentType.Requirements,
    requirements,
    mode: ConditionMode.all,
  };
}

function convertMultiSelect(
  ctx: ImportContext,
  obj: ProjectObj,
): MultiSelectComponent {
  const { min, max } = amountBounds(obj);
  const component: MultiSelectComponent = { type: ComponentType.MultiSelect };
  if (min !== 0) component.minAmount = min;
  if (Number.isFinite(max)) component.maxAmount = max;

  const counter = counterPointType(
    {
      pointTypes: ctx.legacy.pointTypes,
    },
    obj,
  );
  const scoreId = counter === null ? undefined : ctx.ids.ref('score', counter);
  if (scoreId !== undefined) component.counterScoreId = scoreId;

  return component;
}
