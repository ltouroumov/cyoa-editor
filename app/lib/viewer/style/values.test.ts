import { describe, expect, it } from 'vitest';

import {
  border,
  borderRadius,
  color,
  cssUrl,
  dropShadow,
  filterValue,
  filters,
  font,
  gradient,
  length,
  num,
  text,
} from './values';

describe('style values', () => {
  it('reads numbers stored as strings', () => {
    expect(num({ a: '5' }, 'a')).toBe(5);
    expect(num({ a: '' }, 'a')).toBeUndefined();
    expect(length({ rowMargin: '5' }, 'rowMargin', '%')).toBe('5%');
    expect(length({}, 'rowMargin', '%')).toBe('initial');
  });

  it('falls back for absent text and fonts', () => {
    expect(text({ a: '' }, 'a')).toBe('initial');
    expect(font({}, 'a')).toBe('initial');
    expect(font({ a: 'Arial' }, 'a')).toBe('"Arial"');
  });

  it('accepts colours as strings or picker objects', () => {
    expect(color('#fff')).toBe('#fff');
    expect(color({ hex: '#000' })).toBe('#000');
    expect(color(undefined)).toBeUndefined();
  });

  it('builds corner radii the legacy way, ten times the value', () => {
    expect(
      borderRadius(
        { objectBorderRadiusTopLeft: '2', objectBorderRadiusIsPixels: true },
        'objectBorder',
      ),
    ).toBe('20px 0px 0px 0px');
    expect(borderRadius({}, 'objectBorder')).toBe('initial');
  });

  it('needs width, style and colour for a border', () => {
    expect(border({ rowBorderIsOn: true }, 'rowBorder')).toBe('none');
  });

  it('lists the switched-on filters in legacy order with their units', () => {
    expect(
      filters(
        {
          selFilterSaturIsOn: true,
          selFilterSatur: 3,
          selFilterBlurIsOn: true,
          selFilterBlur: 2,
          selFilterHueIsOn: true,
          selFilterHue: 90,
        },
        'selFilter',
      ),
    ).toEqual(['blur(2px)', 'hue-rotate(90deg)', 'saturate(3)']);
  });

  it('applies a zero value but skips a filter without a value', () => {
    expect(
      filters({ reqFilterOpacIsOn: true, reqFilterOpac: 0 }, 'reqFilter'),
    ).toEqual(['opacity(0%)']);
    expect(filters({ reqFilterOpacIsOn: true }, 'reqFilter')).toEqual([]);
  });

  it('builds a drop shadow only when it is on and coloured', () => {
    const shadow = {
      objectDropShadowIsOn: true,
      objectDropShadowH: 1,
      objectDropShadowV: 2,
      objectDropShadowBlur: 3,
      objectDropShadowColor: '#000',
    };
    expect(dropShadow(shadow, 'object')).toEqual([
      'drop-shadow(1px 2px 3px #000)',
    ]);
    expect(dropShadow({ objectDropShadowIsOn: true }, 'object')).toEqual([]);
  });

  it('joins filter lists, or gives none', () => {
    expect(filterValue(['a'], [], ['b', 'c'])).toBe('a b c');
    expect(filterValue([], [])).toBe('none');
  });

  it('quotes and escapes image URLs', () => {
    expect(cssUrl('a "b" (c).png')).toBe('url("a \\"b\\" (c).png")');
    expect(cssUrl('a\\b\nc')).toBe('url("a\\\\b\\a c")');
    expect(cssUrl('')).toBeUndefined();
    expect(cssUrl(undefined)).toBeUndefined();
  });

  it('builds a gradient only when it is on and non-empty', () => {
    const on = { rowGradientIsOn: true, rowGradient: 'red, blue' };
    expect(gradient(on, 'rowGradientIsOn', 'rowGradient')).toBe(
      'linear-gradient(red, blue)',
    );
    expect(
      gradient(
        { rowGradientIsOn: true, rowGradient: '' },
        'rowGradientIsOn',
        'rowGradient',
      ),
    ).toBeUndefined();
    expect(
      gradient({ rowGradient: 'red' }, 'rowGradientIsOn', 'rowGradient'),
    ).toBeUndefined();
  });
});
