import { describe, expect, it } from 'vitest';

import { DefaultProjectConfig } from '~/lib/editor/defaults';
import {
  canDelete,
  createObject,
  insertChild,
  moveAbsolute,
  moveRelative,
  setChildWidth,
} from '~/lib/editor/tree';
import { ObjectType } from '~/lib/types/v2/objects/base';

const kids = () => [{ id: 'a' }, { id: 'b' }];

describe('object tree', () => {
  it('creates named objects', () => {
    expect(createObject(ObjectType.page, 'p1')).toEqual({
      id: 'p1',
      type: ObjectType.page,
      name: 'New Page',
      pageType: 'main',
      requirements: {},
    });
  });

  it('creates rows with an empty set of components', () => {
    expect(createObject(ObjectType.row, 'r')).toMatchObject({
      components: {},
    });
  });

  it('creates buttons', () => {
    expect(createObject(ObjectType.button, 'b')).toEqual({
      id: 'b',
      type: 'button',
      name: 'New Button',
      header: {},
      components: {},
    });
  });

  it('moves a sibling without changing the input', () => {
    const siblings = kids();

    expect(moveRelative(siblings, 'a', 1)).toEqual([{ id: 'b' }, { id: 'a' }]);
    expect(moveRelative(siblings, 'a', -1)).toBeNull();
    expect(moveAbsolute(siblings, 'b', 0)).toEqual([{ id: 'b' }, { id: 'a' }]);
    expect(moveAbsolute(siblings, 'zzz', 0)).toBeNull();
    expect(siblings).toEqual(kids());
  });

  it('appends to the children of a parent that has some', () => {
    const children = new Map([['p', kids()]]);

    insertChild(children, 'p', 'c');

    expect(children.get('p')).toEqual([...kids(), { id: 'c' }]);
  });

  it('keeps the first child of a parent', () => {
    const children = new Map<string, { id: string }[]>();

    insertChild(children, 'p', 'a');
    insertChild(children, 'p', 'b');

    expect(children.get('p')).toEqual(kids());
  });
});

describe('canDelete', () => {
  it('keeps the pages in use', () => {
    expect(canDelete('@default', DefaultProjectConfig)).toBe(false);
    expect(canDelete('@backpack', DefaultProjectConfig)).toBe(false);
    expect(canDelete('r', DefaultProjectConfig)).toBe(true);
  });

  it('sets and clears the width of one child without touching the others', () => {
    const before = kids();
    const wide = setChildWidth(before, 'a', 30);
    expect(wide).toEqual([{ id: 'a', layout: { width: 30 } }, { id: 'b' }]);
    expect(before).toEqual(kids());
    expect(setChildWidth(wide, 'a', undefined)).toEqual([
      { id: 'a', layout: {} },
      { id: 'b' },
    ]);
  });
});
