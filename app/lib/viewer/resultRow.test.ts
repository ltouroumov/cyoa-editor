import { describe, expect, it } from 'vitest';

import type { ProjectRow } from '~/lib/types/v1';
import { resultChoices } from '~/lib/viewer/resultRow';

const rows = [
  {
    id: 'r1',
    resultGroupId: 'weapons',
    objects: [
      { id: 'a', groups: [] },
      { id: 'b', groups: [{ id: 'magic' }] },
    ],
  },
  {
    id: 'r2',
    resultGroupId: '',
    objects: [
      { id: 'c', groups: [{ id: 'other' }, { id: 'magic' }] },
      { id: 'd', groups: [] },
    ],
  },
] as unknown as ProjectRow[];

const ids = (resultGroupId: string, selected: Record<string, number>) =>
  resultChoices(rows, selected, { resultGroupId } as ProjectRow).map(
    ({ obj }) => obj.id,
  );

const all = { d: 1, c: 2, b: 1, a: 1, gone: 1 };

describe('result rows', () => {
  it('lists the picks in project order', () => {
    expect(ids('', all)).toEqual(['a', 'b', 'c', 'd']);
    expect(ids('', { c: 1 })).toEqual(['c']);
  });

  it('lists the choices of a group', () => {
    expect(ids('magic', all)).toEqual(['b', 'c']);
  });

  it('lists the choices of rows carrying the group', () => {
    expect(ids('weapons', all)).toEqual(['a', 'b']);
  });

  it('is empty when nothing matches', () => {
    expect(ids('nope', all)).toEqual([]);
    expect(ids('', {})).toEqual([]);
  });

  it('gives the row each pick comes from', () => {
    const [first] = resultChoices(rows, { c: 1 }, {
      resultGroupId: '',
    } as ProjectRow);
    expect(first.row.id).toBe('r2');
  });
});
