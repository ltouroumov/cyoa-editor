import { describe, expect, it } from 'vitest';

import {
  choicePlacement,
  convertAddon,
  convertChoice,
} from '~/lib/import/v1/choice';
import { createContext } from '~/lib/import/v1/context';
import { obj, pointType, project, row } from '~/lib/import/v1/testing';

function setup(over: Record<string, unknown>) {
  const { ctx, warnings } = createContext(
    project({
      pointTypes: [pointType('p')],
      words: [{ id: 'hero', replaceText: 'Ada' }],
      rows: [row('r', [obj('a', over), obj('b')])],
    }),
  );
  return { ctx, warnings, v1: ctx.legacy.rows[0]!.objects[0]! };
}

const choiceOf = (over: Record<string, unknown>) => {
  const { ctx, v1 } = setup(over);
  return convertChoice(ctx, v1);
};

const condition = (id: string) => ({
  type: 'id',
  required: true,
  reqId: id,
  showRequired: true,
});

describe('convertChoice', () => {
  it('leaves an untouched choice without components', () => {
    const choice = choiceOf({ title: 'A' });

    expect(choice).toEqual({
      id: 'a',
      type: 'choice',
      name: 'A',
      header: { title: 'A' },
      components: {},
    });
  });

  it('puts the image beside the text as V1 did', () => {
    expect(choiceOf({ template: 2 }).header.layout).toBe('left');
    expect(choiceOf({ template: '3' }).header.layout).toBe('right');
  });

  it('writes words as tokens, keeping the name as it was', () => {
    const { ctx, v1 } = setup({
      title: 'hero',
      text: 'Play as hero',
      requireds: [{ ...condition('b'), beforeText: 'hero needs' }],
    });
    const word = ctx.ids.ref('word', 'hero')!;

    const choice = convertChoice(ctx, v1);

    expect(choice.name).toBe('hero');
    expect(choice.header.title).toBe(`{{${word}}}`);
    expect(choice.header.text).toBe(`Play as {{${word}}}`);
    expect(choice.components.requirements?.requirements[0]?.beforeText).toBe(
      `{{${word}}} needs`,
    );
  });

  it('keeps scores, groups and the pick flags as components', () => {
    const c = choiceOf({
      scores: [{ id: 'p', value: '5' }],
      groups: [{ id: 'g' }, { id: 'g' }],
      isNotSelectable: true,
      isImageUpload: true,
      randomWeight: '30',
    }).components;

    expect(c.price?.scores).toHaveLength(1);
    expect(c.groups?.groupIds).toEqual(['g']);
    expect(c['display-only']).toEqual({ type: 'display-only' });
    expect(c['image-upload']).toEqual({ type: 'image-upload' });
    expect(c['draw-weight']?.weight).toBe(30);
  });

  it('leaves out the usual draw weight', () => {
    expect(choiceOf({ randomWeight: 100 }).components).toEqual({});
  });

  it('gives a multi-select no limit it does not have', () => {
    const c = choiceOf({
      isSelectableMultiple: true,
      isMultipleUseVariable: true,
      numMultipleTimesMinus: 0,
      numMultipleTimesPluss: '',
    }).components;

    expect(c['multi-select']).toEqual({ type: 'multi-select' });
  });

  it('counts a multi-select in its point type', () => {
    const c = choiceOf({
      isSelectableMultiple: true,
      multipleScoreId: 'p',
      numMultipleTimesMinus: -2,
      numMultipleTimesPluss: 3,
    }).components;

    expect(c['multi-select']).toEqual({
      type: 'multi-select',
      minAmount: -2,
      maxAmount: 3,
      counterScoreId: 'p',
    });
  });

  it('carries its effects', () => {
    const c = choiceOf({
      activateOtherChoice: true,
      activateThisChoice: 'b',
    }).components;

    expect(c.grants?.targets).toEqual(['b']);
  });

  it('turns private styles into rules of its own', () => {
    const { ctx, v1 } = setup({
      isPrivateStyling: true,
      styling: { objectBgColor: '#ff0000' },
    });

    const choice = convertChoice(ctx, v1);

    expect(choice.styles?.length).toBeGreaterThan(0);
    for (const id of choice.styles!) {
      expect(ctx.data.styles.rules[id]).toBeDefined();
    }
  });
});

describe('convertAddon', () => {
  it('keeps the image and shows it on the same condition', () => {
    const { ctx, v1 } = setup({
      addons: [
        {
          title: 'Extra',
          text: 'hero',
          image: 'https://example.org/a.png',
          requireds: [condition('b')],
        },
      ],
    });

    const addon = convertAddon(ctx, v1.addons[0]!);

    expect(addon.type).toBe('addon');
    expect(addon.name).toBe('Extra');
    expect(addon.header.text).toMatch(/^\{\{.+\}\}$/);
    expect(ctx.data.media.images[addon.header.image!]).toBeDefined();
    expect(addon.components.visibility?.condition).toEqual({ isSelected: 'b' });
  });

  it('is automatic, and needs what it shows on', () => {
    const { ctx, warnings, v1 } = setup({
      addons: [
        {
          title: 'Extra',
          requireds: [{ ...condition('b'), beforeText: 'Only with' }],
        },
      ],
    });

    const { components } = convertAddon(ctx, v1.addons[0]!);

    expect(components['selection-mode']?.mode).toBe('auto');
    expect(components.visibility?.condition).toEqual({ isSelected: 'b' });
    expect(components.requirements?.mode).toBe('all');
    expect(components.requirements?.requirements).toEqual([
      expect.objectContaining({
        type: 'required',
        terms: [{ isSelected: 'b' }],
        beforeText: 'Only with',
        hidden: false,
      }),
    ]);
    expect(warnings).toEqual([]);
  });

  it('gets no condition from an empty requirement', () => {
    const { ctx, v1 } = setup({
      addons: [{ title: 'Extra', requireds: [condition('')] }],
    });

    expect(Object.keys(convertAddon(ctx, v1.addons[0]!).components)).toEqual([
      'selection-mode',
    ]);
  });
});

describe('choicePlacement', () => {
  it('keeps a width of its own', () => {
    const { ctx, v1 } = setup({ objectWidth: 'col-md-4' });

    expect(choicePlacement(ctx, v1)).toEqual({
      id: 'a',
      layout: { width: 20 },
    });
  });

  it('has no layout otherwise', () => {
    const { ctx, v1 } = setup({});

    expect(choicePlacement(ctx, v1)).toEqual({ id: 'a' });
  });
});

describe('what the import cannot keep', () => {
  it('reads a blank point threshold as zero, as the viewer does', () => {
    const c = choiceOf({
      requireds: [
        {
          type: 'points',
          required: true,
          reqId: 'p',
          reqPoints: '',
          operator: 1,
          showRequired: true,
        },
      ],
    }).components;

    expect(c.requirements?.requirements[0]?.terms).toEqual([
      { compare: [{ score: 'p' }, '>', 0] },
    ]);
  });
});
