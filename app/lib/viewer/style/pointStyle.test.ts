import { describe, expect, it } from 'vitest';

import { iconPlacement, scoreColor } from './pointStyle';

import type { PointType } from '~/lib/types/v1';

const pointType = {
  pointColorsIsOn: true,
  positiveColor: { hex: '#0f0' },
  negativeColor: '#f00',
} as PointType;

describe('scoreColor', () => {
  it('gives a negative raw value the positive colour, as legacy does', () => {
    expect(scoreColor(-5, pointType)).toBe('#0f0');
    expect(scoreColor(5, pointType)).toBe('#f00');
  });

  it('leaves the colour alone when point colours are off or unknown', () => {
    expect(
      scoreColor(5, { ...pointType, pointColorsIsOn: false }),
    ).toBeUndefined();
    expect(scoreColor(5, undefined)).toBeUndefined();
  });
});

describe('iconPlacement', () => {
  const at = (imageSidePlacement: boolean, imageOnSide: boolean) =>
    iconPlacement({ imageSidePlacement, imageOnSide } as PointType);

  it('puts the icon outside the whole label by default', () => {
    expect(at(false, false)).toBe('start');
    expect(at(false, true)).toBe('end');
  });

  it('puts the icon next to the number with side placement', () => {
    expect(at(true, false)).toBe('beforeValue');
    expect(at(true, true)).toBe('afterValue');
  });
});
