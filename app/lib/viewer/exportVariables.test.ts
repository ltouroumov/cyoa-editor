import { describe, expect, it } from 'vitest';

import type { PointType, ProjectObj } from '~/lib/types/v1';
import { formatExportMarkdown } from '~/lib/viewer/export';

const requires = (reqId: string) => ({
  type: 'id',
  required: true,
  reqId,
  beforeText: 'Needs',
  requireds: [],
});

describe('Markdown export with variables', () => {
  const obj = {
    id: 'a',
    title: 'A',
    text: '',
    scores: [],
    requireds: [requires('lonely')],
    addons: [{ title: 'Extra', text: '', requireds: [requires('v')] }],
  } as unknown as ProjectObj;
  const points = [
    { id: 'p', activatedId: 'v', beforeText: 'Gated', afterText: '' },
  ] as PointType[];

  const content = formatExportMarkdown({
    pointTypes: points,
    selected: { a: 1 },
    variables: ['v'],
    points: { p: 3 },
    packRows: [
      {
        packRow: { title: 'Row' } as never,
        choices: [{ obj, addons: obj.addons, count: 1, row: {} as never }],
        scores: {},
      },
    ],
    buildNotes: {},
    getObject: () => obj,
    getPointType: () => points[0]!,
    nameOf: (id) => (id === 'v' ? 'Hard' : null),
  });

  it('shows points and requirements gated on a variable', () => {
    expect(content).toContain('Gated 3');
    expect(content).toContain('Needs Hard');
  });

  it('leaves out a line that names only an unlabelled variable', () => {
    expect(content).not.toContain('Needs ???');
    expect(content.match(/Needs/g)).toHaveLength(1);
  });
});
