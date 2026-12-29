/** Brings projects saved in an older V2 shape up to the current one. */
import { clone } from 'ramda';

import {
  BACKPACK_PAGE_ID,
  BACKPACK_VIEW_ID,
  DefaultProjectContent,
  FORMAT_VERSION,
} from '~/lib/editor/defaults';
import { ImportError } from '~/lib/import/ImportError';
import type { Project } from '~/lib/types/v2';
import { EntityType } from '~/lib/types/v2/base';
import { createId } from '~/lib/types/v2/id';
import { ObjectType } from '~/lib/types/v2/objects/base';
import { ComponentType } from '~/lib/types/v2/objects/components/choice';
import { ScoreType } from '~/lib/types/v2/score';

// Old data does not match the current types, which is the point.
type Old = any;

const Layouts: Record<string, string> = { 1: 'top', 2: 'left', 3: 'right' };
const KnownLayouts = new Set(['top', 'left', 'right', 'bottom']);

export function upgradeProject(data: unknown): Project {
  const version = (data as Old)?.formatVersion;
  if (version > FORMAT_VERSION) {
    throw new ImportError(
      'This project was made with a newer version of the editor.',
    );
  }
  // Not an old project: the schema decides whether it is a project at all.
  if (version !== undefined || !(data as Old)?.content) return data as Project;

  const project: Old = clone(data);
  const { content } = project;

  for (const object of Object.values(content.objects ?? {})) {
    upgradeObject(object);
  }

  project.clipboard ??= [];
  for (const item of project.clipboard) {
    if (item.type === EntityType.Object) upgradeObject(item.data);
    if (item.type === EntityType.Style) upgradeStyle(item.data);
  }

  for (const style of Object.values(project.styles?.rules ?? {})) {
    upgradeStyle(style);
  }

  if (!project.config.backpack?.page) addBackpack(project);

  content.groups ??= {};
  content.variables ??= {};
  content.words ??= {};
  project.formatVersion = FORMAT_VERSION;

  return project as Project;
}

function upgradeObject(object: Old) {
  if (object.type === ObjectType.row) {
    object.components ??= {};
    if (object.requirements?.allowedChoices === 0) {
      delete object.requirements.allowedChoices;
    }
  }

  const header = object.header;
  if (header && 'layout' in header && !KnownLayouts.has(header.layout)) {
    const layout = Layouts[header.layout];
    if (layout === undefined) delete header.layout;
    else header.layout = layout;
  }

  const requirements = object.components?.[ComponentType.Requirements];
  for (const requirement of requirements?.requirements ?? []) {
    if (requirement.terms) continue;
    requirement.terms = (requirement.objectIds ?? []).map((id: string) => ({
      isSelected: id,
    }));
    delete requirement.objectIds;
  }

  const price = object.components?.[ComponentType.Scores];
  if (price) price.scores = price.scores.map(upgradeScore);
}

function upgradeScore(score: Old): Old {
  if ('line' in score) return score;

  const { id, scoreId, type, value, activeWhen, hidden } = score;
  const line = {
    scoreId: scoreId ?? '',
    type: type ?? ScoreType.Cost,
    value: value ?? 0,
  };

  return {
    id,
    line: activeWhen
      ? {
          default: null,
          cases: [{ id: createId(), when: activeWhen, value: line }],
        }
      : line,
    ...(hidden === undefined ? {} : { hidden }),
  };
}

// `content` became `contents`, and a background's `image` its `imageUrl`.
function upgradeStyle(style: Old) {
  if (style.content) {
    style.contents = { ...style.content, ...style.contents };
    delete style.content;
  }

  for (const section of Object.values(style) as Old[]) {
    const background = section?.background;
    if (background && 'image' in background) {
      background.imageUrl ??= background.image;
      delete background.image;
    }
  }
}

function addBackpack(project: Old) {
  const { objects, children } = project.content;
  const defaults = clone(DefaultProjectContent);

  for (const id of [BACKPACK_PAGE_ID, BACKPACK_VIEW_ID]) {
    objects[id] = defaults.objects[id];
    children[id] = defaults.children[id];
  }
  children['@root'] = [...(children['@root'] ?? []), { id: BACKPACK_PAGE_ID }];
  project.config.backpack = { page: BACKPACK_PAGE_ID };
}
