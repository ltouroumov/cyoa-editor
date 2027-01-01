/** Edits to the editor's parent/child object tree. */
import { findIndex, propEq } from 'ramda';
import { match } from 'ts-pattern';

import { pageUses } from '~/lib/editor/pages';
import type { ProjectConfig } from '~/lib/types/v2';
import type {
  AddonObject,
  AnyObject,
  ButtonObject,
  ChildObject,
  ChoiceObject,
  PageObject,
  RowObject,
} from '~/lib/types/v2/objects';
import { ObjectType } from '~/lib/types/v2/objects/base';

export const createObject = (type: ObjectType, id: string): AnyObject =>
  match(type)
    .with(
      ObjectType.page,
      () =>
        ({
          id,
          type,
          name: 'New Page',
          pageType: 'main',
          requirements: {},
        }) as PageObject,
    )
    .with(
      ObjectType.row,
      () =>
        ({
          id,
          type,
          name: 'New Row',
          layout: {
            itemAlign: 'left',
            itemWidth: 4,
          },
          requirements: {},
          components: {},
        }) as RowObject,
    )
    .with(
      ObjectType.choice,
      () =>
        ({
          id,
          type,
          name: 'New Choice',
          header: {},
          components: {},
        }) as ChoiceObject,
    )
    .with(
      ObjectType.addon,
      () =>
        ({
          id,
          type,
          name: 'New Addon',
          header: {},
          components: {},
        }) as AddonObject,
    )
    .with(
      ObjectType.button,
      () =>
        ({
          id,
          type,
          name: 'New Button',
          header: {},
          components: {},
        }) as ButtonObject,
    )
    .exhaustive();

export function insertChild(
  children: Map<string, ChildObject[]>,
  parentId: string,
  childId: string,
): void {
  const siblings = children.get(parentId) ?? [];
  children.set(parentId, [...siblings, { id: childId }]);
}

function move(
  siblings: ChildObject[],
  from: number,
  to: number,
): ChildObject[] {
  const result = [...siblings];
  const moved = result.splice(from, 1);
  result.splice(to, 0, ...moved);
  return result;
}

/** The reordered siblings, or `null` when the object cannot move that way. */
export function moveRelative(
  siblings: ChildObject[],
  objectId: string,
  offset: number,
): ChildObject[] | null {
  const index = findIndex(propEq(objectId, 'id'), siblings);
  const target = index + offset;
  if (index < 0 || target < 0 || target > siblings.length - 1) return null;

  return move(siblings, index, target);
}

export function moveAbsolute(
  siblings: ChildObject[],
  objectId: string,
  position: number,
): ChildObject[] | null {
  const index = findIndex(propEq(objectId, 'id'), siblings);
  return index < 0 ? null : move(siblings, index, position);
}

/** `undefined` gives the child back its parent's width. */
export function setChildWidth(
  siblings: ChildObject[],
  childId: string,
  width: number | undefined,
): ChildObject[] {
  return siblings.map((child) => {
    if (child.id !== childId) return child;
    const { width: _, ...layout } = child.layout ?? {};
    return {
      ...child,
      layout: width === undefined ? layout : { ...layout, width },
    };
  });
}

/** A page in use would leave the navigation or backpack pointing at nothing. */
export const canDelete = (objectId: string, config: ProjectConfig): boolean =>
  pageUses(config, objectId).length === 0;
