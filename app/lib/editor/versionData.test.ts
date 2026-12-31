import { describe, expect, it } from 'vitest';

import { BACKPACK_PAGE_ID, DefaultProject } from '~/lib/editor/defaults';
import {
  compressData,
  countContent,
  readVersionData,
} from '~/lib/editor/versionData';
import { ObjectType } from '~/lib/types/v2/objects/base';

describe('version data', () => {
  it('reads back what it compressed', async () => {
    const blob = await compressData(DefaultProject);
    expect(blob.size).toBeLessThan(JSON.stringify(DefaultProject).length);
    expect(await readVersionData(blob)).toEqual(DefaultProject);
  });

  it('passes uncompressed data through', async () => {
    expect(await readVersionData(DefaultProject)).toBe(DefaultProject);
  });

  it('counts the pages and choices still in the project', () => {
    const data = structuredClone(DefaultProject);
    const { objects, children } = data.content;
    const add = (id: string, type: ObjectType, parent?: string) => {
      objects[id] = { id, type, name: id } as any;
      if (parent) (children[parent] ??= []).push({ id });
    };
    add('row', ObjectType.row, '@default');
    add('a', ObjectType.choice, 'row');
    add('addon', ObjectType.addon, 'a');
    add('kept', ObjectType.row, BACKPACK_PAGE_ID);
    add('b', ObjectType.choice, 'kept');
    // Left behind by a deletion: nothing links to them.
    add('gone', ObjectType.row);
    add('c', ObjectType.choice, 'gone');

    expect(countContent(data)).toEqual({ pages: 1, choices: 2 });
  });
});
