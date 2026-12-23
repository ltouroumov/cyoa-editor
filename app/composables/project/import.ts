import {
  clone,
  concat,
  filter,
  isEmpty,
  isNotEmpty,
  keys,
  map,
  omit,
  prop,
  reject,
  startsWith,
} from 'ramda';

import { DefaultProject } from '~/composables/project/defaults';
import { toConditionTerm } from '~/composables/project/import/condition';
import {
  convertChoiceStyles,
  convertRowStyles,
} from '~/composables/project/import/style';
import { V1ProjectSchema } from '~/composables/project/schema/v1-format';
import { V2ProjectSchema } from '~/composables/project/schema/v2-format';
import type { Project as LegacyProject } from '~/composables/project/types/v1';
import type { Project } from '~/composables/project/types/v2';
import type { ConditionTerm } from '~/composables/project/types/v2/condition';
import { createId } from '~/composables/project/types/v2/id';
import type {
  ChoiceObject,
  RowObject,
} from '~/composables/project/types/v2/objects';
import { ObjectType } from '~/composables/project/types/v2/objects/base';
import { ComponentType } from '~/composables/project/types/v2/objects/components/choice';
import {
  ConditionMode,
  ConditionType,
  type ObjectCondition,
} from '~/composables/project/types/v2/objects/components/condition';
import type { LayoutChildProps } from '~/composables/project/types/v2/objects/layout';
import {
  type ObjectScore,
  ScoreType,
} from '~/composables/project/types/v2/score';
import type { EditorProject } from '~/composables/shared/tables/editor_projects';
import { rowItemAlign } from '~/composables/viewer/rowLayout';

type ImportResult = {
  project: Omit<EditorProject, 'id'>;
  data: Project;
};

class ImportError extends Error {}

// Base grid is 60 columns to handle multiples of 2, 3, 4, 5, and 6
const ObjectSizeMap: Record<string, number> = {
  'col-12': 60,
  'col-sm-11': 55,
  'col-sm-10': 50,
  'col-sm-9': 45,
  'col-sm-8': 40,
  'col-sm-7': 35,
  'col-sm-6': 30,
  'col-sm-5': 25,
  'col-md-4': 20,
  'col-md-3': 15,
  'w-20': 12,
  'col-lg-2': 10,
  'w-10': 6,
  'col-xl-1': 5,

  // Deprecated sizes, rounded to nearest supported value
  'w-14': 6,
  'w-12': 6,
  'w-11': 6,
  'w-9': 5,
};

function classToWidth(widthClass: string): number {
  return ObjectSizeMap[widthClass];
}

export async function importProject(inputData: any): Promise<ImportResult> {
  const v1ParseResult = V1ProjectSchema.safeParse(inputData);
  if (v1ParseResult.success) {
    return convertLegacyProject(v1ParseResult.data);
  } else {
    const v2ParseResult = V2ProjectSchema.safeParse(inputData);
    if (v2ParseResult.success) {
      const project = prop('$project', inputData) as EditorProject;
      const data = omit(['$schema', '$project'], inputData) as Project;
      return { project, data };
    } else {
      throw new ImportError('Invalid Schema');
    }
  }
}

function convertLegacyProject(legacy: LegacyProject): ImportResult {
  const project: Omit<EditorProject, 'id'> = {
    name: legacy.rows[0].title,
    tags: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    currentVersion: 1,
  };

  const data = clone(DefaultProject);
  data.content.children['@root'] = [{ id: '@default' }];
  data.content.objects['@default'] = {
    id: '@default',
    type: ObjectType.page,
    name: 'Default',
  };

  // Convert project-level styles to V2 defaults
  const defaultRowStyle = convertRowStyles(legacy.styling, 'Default Row Style');
  const defaultChoiceStyle = convertChoiceStyles(
    legacy.styling,
    'Default Choice Style',
  );
  data.styles.rules[defaultRowStyle.id] = defaultRowStyle;
  data.styles.rules[defaultChoiceStyle.id] = defaultChoiceStyle;
  data.styles.defaults.row = defaultRowStyle.id;
  data.styles.defaults.choice = defaultChoiceStyle.id;

  if (isNotEmpty(legacy.pointTypes)) {
    for (const pointType of legacy.pointTypes) {
      let enabledWhen: ConditionTerm | undefined = undefined;
      if (pointType.activatedId) {
        enabledWhen = { isSelected: pointType.activatedId };
      }

      data.content.scores[pointType.id] = {
        id: pointType.id,
        title: pointType.name,
        unit: pointType.afterText,
        defaultValue: pointType.startingSum,
        activeWhen: enabledWhen,
      };
    }
  }

  data.content.children['@default'] = [];
  for (const row of legacy.rows) {
    data.content.children['@default'].push({ id: row.id });
    const rowObject: RowObject = {
      id: row.id,
      type: ObjectType.row,
      name: row.title,
      header: {
        title: row.title,
      },
      layout: {
        itemAlign: rowItemAlign(row.rowJustify),
        itemWidth: classToWidth(row.objectWidth),
      },
      requirements: {
        allowedChoices: row.allowedChoices,
        display: toConditionTerm(row.requireds),
      },
    };

    if (isNotEmpty(row.titleText)) {
      rowObject.header!.text = row.titleText;
    }

    if (isNotEmpty(row.image)) {
      const mediaId = createId('media');
      data.media.images[mediaId] = {
        id: mediaId,
        isRemote: startsWith('http', row.image),
        data: row.image,
        metadata: {
          title: row.title,
        },
      };

      rowObject.header!.image = mediaId;
    }

    // Convert row-specific styles if present
    if (row.isPrivateStyling && row.styling) {
      const rowStyle = convertRowStyles(row.styling, row.title);
      data.styles.rules[rowStyle.id] = rowStyle;
      rowObject.styles = [rowStyle.id];
    }

    data.content.objects[row.id] = rowObject;
    data.content.children[row.id] = [];
    for (const object of row.objects) {
      let layout: LayoutChildProps | undefined = undefined;
      if (object.objectWidth) {
        layout = { width: classToWidth(object.objectWidth) };
      }

      data.content.children[row.id].push({
        id: object.id,
        layout: layout,
      });
      const choiceObject: ChoiceObject = {
        id: object.id,
        type: ObjectType.choice,
        name: object.title,

        header: {
          title: object.title,
          text: object.text,
          layout: `${object.template}`,
        },

        components: {},
      };

      if (isNotEmpty(object.scores)) {
        const scores: ObjectScore[] = [];

        for (const score of object.scores) {
          const value = Number.parseInt(score.value);
          scores.push({
            id: createId(),
            scoreId: score.id,
            type: value > 0 ? ScoreType.Cost : ScoreType.Gain,
            value: Math.abs(value),
            activeWhen: toConditionTerm(score.requireds),
          });
        }

        choiceObject.components[ComponentType.Scores] = {
          type: ComponentType.Scores,
          scores: scores,
        };
      }

      if (isNotEmpty(object.requireds)) {
        const requirements: ObjectCondition[] = [];

        for (const required of object.requireds) {
          requirements.push({
            id: createId(),
            type: required.required
              ? ConditionType.required
              : ConditionType.incompatible,
            mode:
              required.type === 'or' ? ConditionMode.any : ConditionMode.all,
            objectIds: reject(
              isEmpty,
              concat(
                map(
                  (key: string): string =>
                    // This is some obscure typescript magic
                    prop(key as `reqId${number}`, required),
                  filter(startsWith('reqId'), keys(required)),
                ),
                map(prop('req'), required.orRequired),
              ),
            ),
            activeWhen: isNotEmpty(required.requireds)
              ? toConditionTerm(required.requireds)
              : undefined,
            hidden: !required.showRequired,
          });
        }

        choiceObject.components[ComponentType.Requirements] = {
          type: ComponentType.Requirements,
          requirements: requirements,
          mode: ConditionMode.all,
        };
      }

      if (object.image) {
        const mediaId = createId('media');
        data.media.images[mediaId] = {
          id: mediaId,
          isRemote: startsWith('http', object.image),
          data: object.image,
          metadata: {
            title: object.title,
          },
        };

        choiceObject.header!.image = mediaId;
      }

      // Convert choice-specific styles if present
      if (object.isPrivateStyling && object.styling) {
        const choiceStyle = convertChoiceStyles(object.styling, object.title);
        data.styles.rules[choiceStyle.id] = choiceStyle;
        choiceObject.styles = [choiceStyle.id];
      }

      data.content.objects[object.id] = choiceObject;
      data.content.children[object.id] = [];
      for (const addon of object.addons) {
        const addonId = createId(ObjectType.addon);
        data.content.children[object.id].push({ id: addonId });
        data.content.objects[addonId] = {
          id: addonId,
          type: ObjectType.addon,
          name: addon.title,

          header: {
            title: addon.title,
            text: addon.text,
          },

          components: {},
        };
      }
    }
  }

  return { project, data };
}
