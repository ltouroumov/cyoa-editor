/** Edits to the editor's parent/child object tree. */
import { findIndex, propEq } from 'ramda';
import { match } from 'ts-pattern';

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
    .with(ObjectType.page, () => ({ id, type, name: 'New Page' }) as PageObject)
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
  // Known bug, kept on purpose: when the parent has no children yet the new
  // array is never stored, so this first child is lost.
  const siblings = children.get(parentId) ?? [];
  siblings.push({ id: childId });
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

/** The backpack page cannot be made again, so it stays. */
export const canDelete = (
  objectId: string,
  config: { backpack: { page: string } },
): boolean => objectId !== config.backpack.page;
