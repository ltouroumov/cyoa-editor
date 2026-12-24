import { describe, expect, it } from 'vitest';

import {
  filterProjects,
  mergeProjectLists,
} from '~/lib/viewer/library/projectList';

const p = (id: string, title = id) => ({ id, title, file_url: '' });

describe('mergeProjectLists', () => {
  it('lists local, then cached by title, then remote in list order', () => {
    const result = mergeProjectLists(
      [p('l1', 'Z'), p('c1', 'B'), p('c2', 'A')],
      [p('r2'), p('c1', 'B'), p('r1'), p('c2', 'A')],
    );

    expect(result.map((e) => [e.id, e.source])).toEqual([
      ['l1', 'local'],
      ['c2', 'cached'],
      ['c1', 'cached'],
      ['r2', 'remote'],
      ['r1', 'remote'],
    ]);
  });
});

describe('filterProjects', () => {
  const projects = [{ title: 'Magic School' }, { title: 'Space' }] as any;

  it('matches every word, ignoring case', () => {
    expect(filterProjects(projects, 'school MAG')).toEqual([projects[0]]);
    expect(filterProjects(projects, '')).toBe(projects);
  });
});
