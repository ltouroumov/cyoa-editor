import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { V1ProjectSchema } from './v1-format';

const parse = (data: unknown) => V1ProjectSchema.parse(data);
const sample = (name: string) =>
  JSON.parse(readFileSync(`docs/samples/${name}.json`, 'utf8'));

describe('V1ProjectSchema', () => {
  it.each([
    'buttons-test',
    'layout-test',
    'pictures-test',
    'rare-features-test',
    'styling-test',
    'words-test',
  ])('accepts %s', (name) => {
    expect(V1ProjectSchema.safeParse(sample(name)).success).toBe(true);
  });

  it('fills what old saves leave out', () => {
    const { rows, backpack } = parse({
      rows: [{ id: 'r', objects: [{ id: 'a', styling: 'private' }] }],
    });
    expect(backpack).toEqual([]);
    expect(rows[0]).toMatchObject({
      title: '',
      requireds: [],
      allowedChoices: 0,
      isInfoRow: false,
    });
    expect(rows[0]!.objects[0]).toMatchObject({
      styling: null,
      scores: [],
      addons: [],
      groups: [],
    });
  });

  it('reads operators as numbers, keeping "absent" and "blank" apart', () => {
    const term = (operator?: unknown) => ({
      type: 'points',
      reqId: 'p',
      required: true,
      reqPoints: '5',
      operator,
    });
    const { rows } = parse({
      rows: [
        { id: 'r', objects: [], requireds: [term('2'), term(''), term()] },
      ],
    });
    expect(rows[0]!.requireds.map((t) => t.operator)).toEqual([
      2,
      0,
      undefined,
    ]);
    expect(rows[0]!.requireds[0]!.reqPoints).toBe(5);
  });

  it('keeps numbered requirement ids and unknown keys', () => {
    const { rows } = parse({
      rows: [
        {
          id: 'r',
          objects: [],
          somethingNew: 1,
          requireds: [{ type: 'id', reqId: 'a', reqId4: 'e' }],
        },
      ],
    });
    expect(rows[0]!.requireds[0]!.reqId4).toBe('e');
    expect(rows[0]).toHaveProperty('somethingNew', 1);
  });

  it('rejects something that is not a V1 project', () => {
    expect(V1ProjectSchema.safeParse({ content: {} }).success).toBe(false);
  });
});
