import { describe, expect, it } from 'vitest';

import { createContext } from './context';
import { convertRow, rowPlacement } from './row';
import { obj, project, row } from './testing';

const need = { type: 'id', reqId: 'a', required: true };

const convert = (over: Record<string, unknown>) => {
  const { ctx, warnings } = createContext(
    project({
      rows: [row('r', [], over), row('other', [obj('a')])],
      groups: [{ id: 'g', name: 'G' }],
    }),
  );
  const source = ctx.legacy.rows[0]!;
  return {
    ctx,
    warnings,
    result: convertRow(ctx, source, 'row'),
    placement: rowPlacement(ctx, source),
  };
};
const run = (over: Record<string, unknown>) => convert(over).result;

describe('convertRow', () => {
  it('leaves out the limit of an unlimited row', () => {
    expect(run({ allowedChoices: 0 }).requirements).not.toHaveProperty(
      'allowedChoices',
    );
  });

  it('keeps a limit, and allows nothing in an info row', () => {
    expect(run({ allowedChoices: 2 }).requirements.allowedChoices).toBe(2);
    expect(
      run({ allowedChoices: 2, isInfoRow: true }).requirements.allowedChoices,
    ).toBe(false);
  });

  it('hides the row on its requirements', () => {
    expect(run({ requireds: [need] }).requirements).toEqual({
      display: { isSelected: 'a' },
    });
  });

  it('also deselects when the row says so', () => {
    expect(
      run({ requireds: [need], deselectChoices: true }).requirements,
    ).toEqual({
      display: { isSelected: 'a' },
      choices: { isSelected: 'a' },
    });
  });

  it('maps templates and layout settings', () => {
    expect(run({ template: 2 }).header!.layout).toBe('right');
    expect(
      run({ choicesShareTemplate: true, textIsRemoved: true }).layout,
    ).toMatchObject({ uniformItems: true, hideItemText: true });
    expect(run({ rowJustify: 'space-between' }).layout.itemAlign).toBe(
      'space-between',
    );
    expect(run({ objectWidth: 'col-md-3' }).layout.itemWidth).toBe(15);
    expect(run({ objectWidth: 'nonsense' }).layout.itemWidth).toBe(60);
  });

  it('places a half-width row', () => {
    expect(convert({ width: true }).placement).toEqual({
      id: 'r',
      layout: { width: 30 },
    });
    expect(convert({}).placement).toEqual({ id: 'r' });
  });

  it('puts the choices of a grouped row in its group', () => {
    expect(run({ resultGroupId: 'g' }).components).toEqual({
      groups: { type: 'groups', groupIds: ['g'] },
    });
  });

  it('turns a result row into a view of everything', () => {
    expect(run({ isResultRow: true }).components).toEqual({
      'backpack-view': { type: 'backpack-view' },
    });
  });

  it('filters a result view by its group', () => {
    expect(
      run({ isResultRow: true, resultGroupId: 'g', resultShowRowTitle: true })
        .components,
    ).toEqual({
      'backpack-view': {
        type: 'backpack-view',
        groupIds: ['g'],
        showRowTitles: true,
      },
    });
  });

  it('warns about the choices of a result row', () => {
    const { ctx, warnings } = createContext(
      project({ rows: [row('r', [obj('a')], { isResultRow: true })] }),
    );
    convertRow(ctx, ctx.legacy.rows[0]!, 'row');
    expect(warnings.map((w) => w.code)).toEqual(['result-row-choices']);
  });

  it('keeps titles, images and private styles', () => {
    const { ctx, result } = convert({
      title: 'Title',
      titleText: 'Text',
      image: 'data:x',
      isPrivateStyling: true,
      styling: { rowTitle: 'Arial' },
    });
    expect(result).toMatchObject({
      id: 'r',
      type: 'row',
      name: 'Title',
      header: { title: 'Title', text: 'Text' },
    });
    expect(ctx.data.media.images[result.header!.image!]!.data).toBe('data:x');
    expect(
      result.styles!.map((id) => ctx.data.styles.rules[id]!.target),
    ).toEqual(['row', 'choice', 'addon', 'score']);
  });
});

describe('the row header form', () => {
  const header = (over: Record<string, unknown>) => {
    const { ctx } = createContext(project({ rows: [row('r', [], over)] }));
    return convertRow(ctx, ctx.legacy.rows[0]!, 'row').header!;
  };

  it('is extended when there is something it would otherwise hide', () => {
    expect(header({ titleText: 'About' }).isExtended).toBe(true);
    expect(header({ image: 'data:image/png;base64,AA==' }).isExtended).toBe(
      true,
    );
    expect(header({ title: 'Plain' }).isExtended).toBeUndefined();
  });
});
