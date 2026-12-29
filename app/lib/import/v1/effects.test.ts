import { describe, expect, it } from 'vitest';

import { convertChoice } from '~/lib/import/v1/choice';
import { createContext } from '~/lib/import/v1/context';
import { convertEffects, warnLastingExclusions } from '~/lib/import/v1/effects';
import { convertRow } from '~/lib/import/v1/row';
import { obj, pointType, project, row } from '~/lib/import/v1/testing';

/** The first choice is `a`; `b`, `c`, the row `r2`, `g` and `p` exist. */
function effectsOfA(over: Record<string, unknown>) {
  const { ctx, warnings } = createContext(
    project({
      pointTypes: [pointType('p')],
      groups: [{ id: 'g', name: 'G', elements: [] }],
      rows: [
        row('r1', [obj('a', over), obj('b'), obj('c')]),
        row('r2', [obj('d')]),
      ],
    }),
  );
  const components = convertEffects(ctx, ctx.legacy.rows[0]!.objects[0]!);
  return { components, codes: warnings.map((w) => w.code) };
}

/** Converts every choice, then looks for one-sided exclusions. */
function lasting(over: Record<string, unknown>) {
  const { ctx, warnings } = createContext(project(over));
  for (const legacyRow of ctx.legacy.rows) {
    const converted = convertRow(ctx, legacyRow, 'row');
    const rowId = converted.id;
    ctx.data.content.objects[rowId] = converted;
    ctx.data.content.children[rowId] = legacyRow.objects.map((legacyObj) => {
      const choice = convertChoice(ctx, legacyObj);
      ctx.data.content.objects[choice.id] = choice;
      return { id: choice.id };
    });
  }
  warnings.length = 0;
  warnLastingExclusions(ctx);
  return warnings;
}

const excluding = (targets: string) => ({
  deactivateOtherChoice: true,
  deactivateThisChoice: targets,
});

describe('convertEffects', () => {
  it('grants, excludes and adjusts', () => {
    const { components: c, codes } = effectsOfA({
      activateOtherChoice: true,
      activateThisChoice: 'b, zzz,',
      deactivateOtherChoice: true,
      deactivateThisChoice: 'c,g',
      addToAllowChoice: true,
      idOfAllowChoice: 'r2',
      numbAddToAllowChoice: 1,
      multiplyPointtypeIsOn: true,
      pointTypeToMultiply: 'p',
      multiplyWithThis: '2',
    });

    expect(c.grants?.targets).toEqual(['b']);
    expect(c.excludes?.targets).toEqual(['c', 'g']);
    expect(c['adjust-limit']?.limits).toEqual([{ rowId: 'r2', add: 1 }]);
    expect(c['multiply-score']?.factors).toEqual([
      { scoreId: 'p', op: 'multiply', by: 2 },
    ]);
    expect(codes).toEqual(['missing-reference']);
  });

  it('divides, and takes a factor from a point type', () => {
    const { components } = effectsOfA({
      multiplyPointtypeIsOn: true,
      multiplyPointtypeIsId: true,
      pointTypeToMultiply: 'p',
      multiplyWithThis: 'p',
      dividePointtypeIsOn: true,
      pointTypeToDivide: 'p',
      divideWithThis: 4,
    });

    expect(components['multiply-score']?.factors).toEqual([
      { scoreId: 'p', op: 'multiply', by: { score: 'p' } },
      { scoreId: 'p', op: 'divide', by: 4 },
    ]);
  });

  it('ignores effects that are switched off', () => {
    const { components } = effectsOfA({
      activateThisChoice: 'b',
      deactivateThisChoice: 'c',
    });

    expect(components).toEqual({});
  });

  it('adds no component that would be empty', () => {
    const { components, codes } = effectsOfA({
      activateOtherChoice: true,
      activateThisChoice: 'zzz, ',
      addToAllowChoice: true,
      idOfAllowChoice: 'nowhere',
      numbAddToAllowChoice: 1,
    });

    expect(components).toEqual({});
    expect(codes).toEqual(['missing-reference']);
  });

  it('warns that a reset on select is dropped', () => {
    const { codes } = effectsOfA({ cleanACtivatedOnSelect: true });

    expect(codes).toEqual(['reset-dropped']);
  });
});

describe('warnLastingExclusions', () => {
  it('warns only about one-sided exclusions', () => {
    const warnings = lasting({
      rows: [
        row('r', [
          obj('a', excluding('b')),
          obj('b', excluding('a')),
          obj('c', excluding('a')),
        ]),
      ],
    });

    expect(warnings).toMatchObject([
      { code: 'lasting-exclusion', objectId: 'c' },
    ]);
  });

  it('does not warn when every member excludes the shared group', () => {
    const member = (id: string) =>
      obj(id, { ...excluding('g'), groups: [{ id: 'g' }] });

    const warnings = lasting({
      groups: [{ id: 'g', name: 'G', elements: [] }],
      rows: [row('r', [member('a'), member('b')])],
    });

    expect(warnings).toEqual([]);
  });

  it('counts the members a group takes from its row', () => {
    const warnings = lasting({
      rows: [
        row('r', [obj('a')], { resultGroupId: 'g' }),
        row('s', [obj('c', excluding('g'))]),
      ],
    });

    // The row lists `g`, so `a` is a member although it names no group.
    expect(warnings).toMatchObject([
      { code: 'lasting-exclusion', objectId: 'c' },
    ]);
  });
});
