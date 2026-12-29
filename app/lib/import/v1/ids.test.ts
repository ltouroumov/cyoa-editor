import { beforeEach, describe, expect, it } from 'vitest';

import { buildIds, groupIds } from './ids';
import { obj, pointType, project, row } from './testing';

import type { ImportWarning } from '~/lib/import/warnings';

let warnings: ImportWarning[] = [];
const warn = (warning: ImportWarning) => warnings.push(warning);
beforeEach(() => {
  warnings = [];
});

describe('buildIds', () => {
  it('renames the later kind when two share an id', () => {
    const ids = buildIds(
      project({
        rows: [row('pts', [obj('a')])],
        pointTypes: [pointType('pts')],
      }),
      warn,
    );
    expect(ids.ref('row', 'pts')).toBe('pts');
    expect(ids.ref('score', 'pts')).not.toBe('pts');
    expect(warnings.map((w) => w.code)).toEqual(['id-renamed']);
  });

  it('sends references to the last of two choices with one id', () => {
    const data = project({ rows: [row('r', [obj('a'), obj('a')])] });
    const [first, last] = data.rows[0]!.objects;
    const ids = buildIds(data, warn);

    expect(ids.of(last!)).toBe('a');
    expect(ids.of(first!)).not.toBe('a');
    expect(ids.ref('choice', 'a')).toBe('a');
  });

  it('declares groups that only rows and choices mention', () => {
    const data = project({
      groups: [{ id: 'g1', name: 'One' }],
      rows: [
        row('r', [obj('a', { groups: [{ id: 'g2' }] })], {
          resultGroupId: 'g3',
        }),
      ],
    });
    expect(groupIds(data).sort()).toEqual(['g1', 'g2', 'g3']);
    expect(buildIds(data, warn).ref('group', 'g3')).toBe('g3');
  });

  it('keeps reserved ids free', () => {
    const data = project({ rows: [row('@default')] });
    expect(buildIds(data, warn).ref('row', '@default')).not.toBe('@default');
  });

  it('claims nothing for a word that is a point total', () => {
    const data = project({
      pointTypes: [pointType('pts')],
      words: [{ id: 'pts', replaceText: '' }],
    });
    buildIds(data, warn);
    expect(warnings).toEqual([]);
  });

  it('renames a word token that cannot be written between braces', () => {
    const data = project({ words: [{ id: '{x}', replaceText: 'y' }] });
    expect(buildIds(data, warn).ref('word', '{x}')).not.toContain('{');
    expect(warnings).toEqual([]);
  });

  it('does not know ids that nothing declares', () => {
    expect(buildIds(project(), warn).ref('choice', 'gone')).toBeUndefined();
  });
});
