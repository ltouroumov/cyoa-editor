import { describe, expect, it } from 'vitest';

import { createContext } from './context';
import { convertPointTypes } from './pointTypes';
import { obj, pointType, project, row } from './testing';

const convert = (over: Record<string, unknown>) => {
  const { ctx } = createContext(
    project({
      rows: [row('r', [obj('a')])],
      pointTypes: [pointType('p', over)],
    }),
  );
  convertPointTypes(ctx);
  return { ctx, score: ctx.data.content.scores.p! };
};

describe('convertPointTypes', () => {
  it('converts limits, sign, icon and activation', () => {
    const { ctx, score } = convert({
      name: 'Gold',
      startingSum: 10,
      afterText: 'g',
      beforeText: 'Cost:',
      activatedId: 'a',
      belowZeroNotAllowed: true,
      plussOrMinusAdded: true,
      iconIsOn: true,
      image: 'https://x/i.png',
      imageOnSide: true,
      imageSidePlacement: true,
    });

    expect(score).toMatchObject({
      id: 'p',
      title: 'Gold',
      unit: 'g',
      beforeText: 'Cost:',
      defaultValue: 10,
      activeWhen: { isSelected: 'a' },
      minValue: 0,
      sign: 'natural',
      icon: { placement: 'afterValue' },
    });
    expect(ctx.data.media.images[score.icon!.imageId]).toMatchObject({
      isRemote: true,
      data: 'https://x/i.png',
    });
  });

  it('leaves out what is off', () => {
    const { score } = convert({ image: 'data:x', startingSum: 1 });
    for (const key of ['activeWhen', 'minValue', 'sign', 'icon', 'styles']) {
      expect(score).not.toHaveProperty(key);
    }
  });

  it('keeps inverted signs and point colours', () => {
    const { ctx, score } = convert({
      plussOrMinusAdded: true,
      plussOrMinusInverted: true,
      pointColorsIsOn: true,
      positiveColor: '#00ff00',
    });
    expect(score.sign).toBe('inverted');
    expect(ctx.data.styles.rules[score.styles![0]!]).toMatchObject({
      target: 'score',
      gain: { textColor: '#00ff00' },
    });
  });
});
