import { describe, expect, it } from 'vitest';

import { placeholderImage } from './placeholder';

const svg = (url: string) => decodeURIComponent(url.split(',')[1]);

describe('placeholderImage', () => {
  it('keeps the size of the picture it replaces', () => {
    const url = placeholderImage(640, 200);
    expect(url.startsWith('data:image/svg+xml,')).toBe(true);
    expect(svg(url)).toContain('width="640" height="200"');
  });
  it('has a size even when the picture never loaded', () => {
    expect(svg(placeholderImage(0, 0))).toContain('width="400" height="300"');
  });
});
