import { describe, expect, it } from 'vitest';

import { convertButton } from './button';
import { createContext } from './context';
import { obj, pointType, project, row } from './testing';

const convert = (over: Record<string, unknown>) => {
  const { ctx, warnings } = createContext(
    project({
      rows: [row('r', [obj('a')], { isButtonRow: true, ...over })],
      pointTypes: [pointType('pts')],
    }),
  );
  return { button: convertButton(ctx, ctx.legacy.rows[0]!), warnings };
};

const draw = { buttonRandom: true, buttonRandomNumber: '2' };
const points = {
  buttonTypeRadio: 'sumaddon',
  btnPointAddon: true,
  pointTypeRandom: 'pts',
};

describe('convertButton', () => {
  it('draws choices', () => {
    const { button } = convert({
      ...draw,
      isWeightedRandom: true,
      buttonText: 'Roll',
    });
    expect(button).toMatchObject({
      type: 'button',
      name: 'Roll',
      header: { title: 'Roll' },
    });
    expect(button!.components).toEqual({
      draw: { type: 'draw', count: 2, weighted: true },
    });
  });

  it('rolls a score, lowest bound first', () => {
    const { button } = convert({ ...points, randomMin: 6, randomMax: 1 });
    expect(button!.name).toBe('Button');
    expect(button!.components).toEqual({
      'roll-score': { type: 'roll-score', scoreId: 'pts', min: 1, max: 6 },
    });
  });

  it('toggles a variable', () => {
    const { button } = convert({ buttonId: 'v', buttonType: true });
    expect(button!.components).toEqual({
      toggle: { type: 'toggle', variableId: 'v' },
    });
  });

  it('disables a permanent toggle once it is set', () => {
    const { button } = convert({ buttonId: 'v' });
    expect(button!.components.requirements!.requirements).toMatchObject([
      {
        type: 'incompatible',
        mode: 'any',
        terms: [{ isSet: 'v' }],
        hidden: true,
      },
    ]);
  });

  it('disables a button once its row has a pick', () => {
    const { button } = convert({ ...draw, onlyIfNoChoices: true });
    expect(button!.components.requirements!.requirements).toMatchObject([
      {
        type: 'required',
        mode: 'all',
        terms: [{ compare: [{ count: 'r' }, '==', 0] }],
        hidden: true,
      },
    ]);
  });

  it.each([
    ['an unknown point type', { ...points, pointTypeRandom: 'gone' }],
    ['no variable', {}],
    ['a variable that names a choice', { buttonId: 'a' }],
    ['nothing to draw', { ...draw, buttonRandomNumber: 0 }],
  ])('drops a button with %s', (_, over) => {
    const { button, warnings } = convert(over);
    expect(button).toBeNull();
    expect(warnings.map((w) => w.code)).toEqual(['inert-button']);
  });

  it('makes no button for an ordinary row', () => {
    const { button, warnings } = convert({ ...draw, isButtonRow: false });
    expect(button).toBeNull();
    expect(warnings).toEqual([]);
  });
});
