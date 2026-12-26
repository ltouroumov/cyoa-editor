import { describe, expect, it } from 'vitest';

import { border, borderRadius, color, font, length, num, text } from './values';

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
});
