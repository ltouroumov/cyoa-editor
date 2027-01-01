/** Converts a V1 project to V2. */
import { BACKPACK_PAGE_ID } from '~/lib/editor/defaults';
import { convertBackpack } from '~/lib/import/v1/backpack';
import { convertButton } from '~/lib/import/v1/button';
import {
  choicePlacement,
  convertAddon,
  convertChoice,
} from '~/lib/import/v1/choice';
import { type ImportContext, createContext } from '~/lib/import/v1/context';
import { warnLastingExclusions } from '~/lib/import/v1/effects';
import { convertGroups, convertVariables } from '~/lib/import/v1/groups';
import { convertPointTypes } from '~/lib/import/v1/pointTypes';
import { convertRow, rowPlacement } from '~/lib/import/v1/row';
import { convertProjectStyles } from '~/lib/import/v1/style';
import { convertWords } from '~/lib/import/v1/words';
import type { ImportWarning } from '~/lib/import/warnings';
import type { ProjectRow, Project as V1Project } from '~/lib/types/v1';
import type { Project } from '~/lib/types/v2';
import { ObjectType } from '~/lib/types/v2/objects/base';

export function convertLegacyProject(legacy: V1Project): {
  data: Project;
  warnings: ImportWarning[];
} {
  const { ctx, warnings } = createContext(legacy);

  convertGroups(ctx);
  convertVariables(ctx);
  convertPointTypes(ctx);
  convertWords(ctx);

  const styles = convertProjectStyles(legacy.styling);
  ctx.addStyles(styles.rules);
  ctx.data.styles.defaults = styles.defaults;

  const { objects, children } = ctx.data.content;
  objects['@default'] = {
    id: '@default',
    type: ObjectType.page,
    name: 'Default',
    pageType: 'main',
    requirements: {},
  };
  children['@root'] = [{ id: '@default' }, { id: BACKPACK_PAGE_ID }];
  children['@default'] = legacy.rows.map((row) => {
    addRow(ctx, row);
    return rowPlacement(ctx, row);
  });
  convertBackpack(ctx);

  warnLastingExclusions(ctx);

  return { data: ctx.data, warnings };
}

/** A row with its button and choices. */
function addRow(ctx: ImportContext, row: ProjectRow): void {
  const { objects, children } = ctx.data.content;
  const converted = convertRow(ctx, row, 'row');
  objects[converted.id] = converted;

  const button = convertButton(ctx, row);
  if (button) objects[button.id] = button;

  const choices = row.objects.map((obj) => {
    const choice = convertChoice(ctx, obj);
    objects[choice.id] = choice;
    children[choice.id] = obj.addons.map((v1Addon) => {
      const addon = convertAddon(ctx, v1Addon);
      objects[addon.id] = addon;
      return { id: addon.id };
    });
    return choicePlacement(ctx, obj);
  });

  children[converted.id] = button ? [{ id: button.id }, ...choices] : choices;
}
