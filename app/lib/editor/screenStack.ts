import { has, isNil } from 'ramda';

import type { ProjectMedia, ProjectStyles } from '~/lib/types/v2';
import type { AnyObject } from '~/lib/types/v2/objects';
import { ObjectType } from '~/lib/types/v2/objects/base';
import type { ProjectScore } from '~/lib/types/v2/score';

export type StackSource = {
  objects: Map<string, AnyObject>;
  scores: Map<string, ProjectScore>;
  styles: ProjectStyles;
  media: ProjectMedia;
  getParents: (id: string) => string[];
};

/** The editor screens leading to an object, score, style or image. */
export function buildStackFromObjectId(
  source: StackSource,
  objectId: string,
  hint?: string,
): any[] {
  const stack = [];

  if ((hint === 'object' || isNil(hint)) && source.objects.has(objectId)) {
    const parents = source.getParents(objectId);
    for (const parentId of parents) {
      const object = source.objects.get(parentId)!;
      switch (object.type) {
        case ObjectType.page:
          stack.push({
            type: 'edit-page',
            pageId: object.id,
          });
          break;
        case ObjectType.row:
          stack.push({
            type: 'edit-row',
            rowId: object.id,
          });
          break;
        case ObjectType.choice:
          stack.push({
            type: 'edit-choice',
            choiceId: object.id,
          });
          break;
        // A button has no screen yet.
        case ObjectType.button:
          break;
        case ObjectType.addon:
          stack.push({
            type: 'edit-addon',
            addonId: object.id,
          });
          break;
      }
    }
  } else if ((hint === 'score' || isNil(hint)) && source.scores.has(objectId)) {
    stack.push({
      type: 'edit-score',
      scoreId: objectId,
    });
  } else if (
    (hint === 'style' || isNil(hint)) &&
    has(objectId, source.styles.rules)
  ) {
    stack.push({
      type: 'edit-style',
      styleId: objectId,
    });
  } else if (
    (hint === 'image' || isNil(hint)) &&
    has(objectId, source.media.images)
  ) {
    stack.push({
      type: 'edit-image',
      imageId: objectId,
    });
  }

  return stack;
}
