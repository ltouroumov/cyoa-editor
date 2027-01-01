import { describe, expect, it } from 'vitest';

import { convertBackpack } from './backpack';
import { createContext } from './context';
import { convertGroups, convertVariables } from './groups';
import { obj, project, row } from './testing';

import { convertLegacyProject } from './index';

const convert = (over: Record<string, unknown>) => {
  const { ctx, warnings } = createContext(project(over));
  convertBackpack(ctx);
  return { data: ctx.data, warnings };
};

const groups = [
  { id: 'g', name: 'G' },
  { id: 'h', name: 'H' },
];
const view = (data: ReturnType<typeof convert>['data'], id: string) =>
  (data.content.objects[id] as any).components['backpack-view'];

describe('convertBackpack', () => {
  it('lays out an imported project like a new one', () => {
    const { data } = convertLegacyProject(project({}));
    expect(data.config.pages).toEqual({
      start: '@default',
      navigation: [{ id: '@default.entry', page: '@default' }],
    });
    expect(data.content.objects['@default']).toMatchObject({
      pageType: 'main',
    });
  });

  it('creates an empty page for a project without backpack rows', () => {
    const { data } = convert({});
    expect(data.config.backpack).toEqual({ tabs: [{ page: '@backpack' }] });
    expect(data.content.objects['@backpack']).toMatchObject({
      type: 'page',
      pageType: 'backpack',
    });
    expect(data.content.children['@backpack']).toEqual([]);
  });

  it('lists a group, or the choices without one', () => {
    const { data } = convert({
      groups,
      backpack: [row('b1', [], { resultGroupId: 'g' }), row('b2')],
      styling: { backPackWidth: '900' },
    });
    expect(data.content.children['@backpack']).toEqual([
      { id: 'b1' },
      { id: 'b2' },
    ]);
    expect(view(data, 'b1')).toEqual({
      type: 'backpack-view',
      groupIds: ['g'],
      showScores: true,
      hideWhenEmpty: true,
    });
    expect(view(data, 'b2')).toEqual({
      type: 'backpack-view',
      ungrouped: true,
      showScores: true,
      hideWhenEmpty: true,
    });
    expect(data.config.backpack.width).toBe(900);
  });

  it('warns about what would change', () => {
    const { data, warnings } = convert({
      groups,
      rows: [row('r', [obj('a', { groups: [{ id: 'g' }, { id: 'h' }] })])],
      backpack: [
        row('b1', [obj('lost')], { resultGroupId: 'g' }),
        row('b2', [], {
          resultGroupId: 'h',
          requireds: [{ type: 'id', reqId: 'a', required: true }],
        }),
      ],
    });
    expect(warnings.map((w) => w.code).sort()).toEqual([
      'backpack-choices',
      'backpack-condition',
      'backpack-duplicate',
    ]);
    expect(data.content.children.b1).toEqual([]);
    expect((data.content.objects.b2 as any).requirements.display).toEqual({
      isSelected: 'a',
    });
  });

  it('does not warn about a choice that V1 lists twice too', () => {
    const { warnings } = convert({
      groups,
      rows: [row('r', [obj('a', { groups: [{ id: 'g' }] })])],
      backpack: [
        row('b1', [], { resultGroupId: 'g' }),
        row('b2', [], { resultGroupId: 'g' }),
      ],
    });
    expect(warnings).toEqual([]);
  });
});

describe('convertGroups and convertVariables', () => {
  it('declares what rows, choices and buttons mention', () => {
    const { ctx } = createContext(
      project({
        groups: [{ id: 'g', name: 'Declared' }],
        variables: [{ id: 'v', isTrue: true }],
        rows: [
          row('r', [obj('a', { groups: [{ id: 'other' }] })], {
            isButtonRow: true,
            buttonId: 'w',
            buttonText: 'Switch',
          }),
        ],
      }),
    );
    convertGroups(ctx);
    convertVariables(ctx);

    expect(ctx.data.content.groups).toEqual({
      g: { id: 'g', name: 'Declared' },
      other: { id: 'other', name: 'other' },
    });
    expect(ctx.data.content.variables).toEqual({
      v: { id: 'v', name: 'v', default: true },
      w: { id: 'w', name: 'Switch', default: false },
    });
  });
});
