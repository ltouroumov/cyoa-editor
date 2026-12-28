import { describe, expect, it } from 'vitest';

import { groupPackRows } from '~/lib/viewer/backpack';
import { buildIndexMap } from '~/lib/viewer/projectIndex';
import { makeLookup, makeProject } from '~/lib/viewer/testing/fixtureProject';

describe('groupPackRows with variables', () => {
  it('keeps addons and scores that depend on an active variable', () => {
    const project = makeProject();
    const needsV = [
      { type: 'id', required: true, reqId: 'v', requireds: [] },
    ] as never;
    const choice = project.data.rows[0]!.objects[0]!;
    choice.addons = [{ title: 'Extra', requireds: needsV } as never];
    choice.scores = [{ id: 'p', value: '2', requireds: needsV } as never];
    const lookup = makeLookup(project);
    const input = {
      lookup,
      backpack: project.data.backpack,
      indexMap: buildIndexMap(project.data.rows),
      selected: { a: 1 },
      points: {},
    };

    const [off] = groupPackRows(input);
    const [on] = groupPackRows({
      ...input,
      buttons: { variables: ['v'], amounts: {} },
    });

    expect(off!.choices[0]!.addons).toHaveLength(0);
    expect(on!.choices[0]!.addons).toHaveLength(1);
    expect(on!.scores.p).toEqual({ cost: 2, gain: 0 });
  });
});
