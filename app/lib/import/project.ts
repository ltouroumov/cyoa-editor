import { clone, isNotEmpty, isNotNil, omit, prop, startsWith } from 'ramda';

import { BACKPACK_PAGE_ID, DefaultProject } from '~/lib/editor/defaults';
import { toConditionTerm } from '~/lib/import/condition';
import { ImportError } from '~/lib/import/ImportError';
import { V1ProjectSchema } from '~/lib/import/schema/v1-format';
import {
  V2FileSchema,
  V2ProjectSchema,
  V2SchemaId,
} from '~/lib/import/schema/v2-format';
import { upgradeProject } from '~/lib/import/upgrade';
import { rawRefs } from '~/lib/import/v1/refs';
import { convertRequirement } from '~/lib/import/v1/requirement';
import { convertScores } from '~/lib/import/v1/scores';
import {
  convertChoiceStyles,
  convertProjectStyles,
  convertRowStyles,
} from '~/lib/import/v1/style';
import type { EditorProject } from '~/lib/shared/tables/editor_projects';
import type { Project as LegacyProject } from '~/lib/types/v1';
import type { Project } from '~/lib/types/v2';
import type { ConditionTerm } from '~/lib/types/v2/condition';
import { createId } from '~/lib/types/v2/id';
import type { ChoiceObject, RowObject } from '~/lib/types/v2/objects';
import { ObjectType } from '~/lib/types/v2/objects/base';
import { ComponentType } from '~/lib/types/v2/objects/components/choice';
import { ConditionMode } from '~/lib/types/v2/objects/components/condition';
import type { HeaderLayout } from '~/lib/types/v2/objects/components/header';
import type { LayoutChildProps } from '~/lib/types/v2/objects/layout';
import type { AnySimpleStyle } from '~/lib/types/v2/styles';
import { rowItemAlign } from '~/lib/viewer/layout/rowLayout';

type ImportResult = {
  project: Omit<EditorProject, 'id'>;
  data: Project;
};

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

const ChoiceLayouts: Record<string, HeaderLayout> = {
  '1': 'top',
  '2': 'left',
  '3': 'right',
};

function addStyles(data: Project, rules: AnySimpleStyle[]): string[] {
  for (const rule of rules) data.styles.rules[rule.id] = rule;
  return rules.map((rule) => rule.id);
}

function classToWidth(widthClass: string): number {
  return ObjectSizeMap[widthClass];
}

export async function importProject(inputData: any): Promise<ImportResult> {
  if (inputData?.$schema === V2SchemaId) return readV2File(inputData);

  const v1ParseResult = V1ProjectSchema.safeParse(inputData);
  if (v1ParseResult.success) {
    return convertLegacyProject(v1ParseResult.data);
  }
  throw new ImportError('Invalid Schema');
}

function readV2File(inputData: any): ImportResult {
  const file = V2FileSchema.safeParse(inputData);
  if (!file.success) throw new ImportError('Invalid Schema');

  const data = upgradeProject(omit(['$schema', '$project'], inputData));
  if (!V2ProjectSchema.safeParse(data).success) {
    throw new ImportError('Invalid Schema');
  }

  const project = {
    ...newProject(file.data.$project.name),
    ...(prop('$project', inputData) as object),
  };
  return { project, data };
}

function newProject(name: string): Omit<EditorProject, 'id'> {
  return {
    name,
    tags: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    currentVersion: 1,
  };
}

function convertLegacyProject(legacy: LegacyProject): ImportResult {
  const project = newProject(legacy.rows[0]?.title || 'Imported Project');

  const data = clone(DefaultProject);
  // The defaults bring a backpack view that an imported project replaces.
  data.content.objects = {
    '@default': { id: '@default', type: ObjectType.page, name: 'Default' },
    [BACKPACK_PAGE_ID]: {
      id: BACKPACK_PAGE_ID,
      type: ObjectType.page,
      name: 'Backpack',
    },
  };
  data.content.children = {
    '@root': [{ id: '@default' }, { id: BACKPACK_PAGE_ID }],
    '@default': [],
    [BACKPACK_PAGE_ID]: [],
  };

  // Convert project-level styles to V2 defaults
  const projectStyles = convertProjectStyles(legacy.styling);
  addStyles(data, projectStyles.rules);
  data.styles.defaults = projectStyles.defaults;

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

  for (const row of legacy.rows) {
    data.content.children['@default']!.push({ id: row.id });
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
        // V1 writes "no limit" as 0.
        allowedChoices: row.allowedChoices || undefined,
        display: toConditionTerm(row.requireds),
      },
      components: {},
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
      rowObject.styles = addStyles(
        data,
        convertRowStyles(row.styling, row.title),
      );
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
          layout: ChoiceLayouts[object.template],
        },

        components: {},
      };

      const scores = convertScores(object.scores, rawRefs, () => {}, object.id);
      if (isNotEmpty(scores)) {
        choiceObject.components[ComponentType.Scores] = {
          type: ComponentType.Scores,
          scores,
        };
      }

      const requirements = object.requireds
        .map((term) => convertRequirement(term, rawRefs))
        .filter(isNotNil);
      if (isNotEmpty(requirements)) {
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
        choiceObject.styles = addStyles(
          data,
          convertChoiceStyles(object.styling, object.title),
        );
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
