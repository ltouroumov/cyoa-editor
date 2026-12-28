import { describe, expect, it } from 'vitest';

import { encodePicture, shrinkPlan } from '~/lib/viewer/pictures/shrink';

describe('picture shrinking', () => {
  it('keeps a small file', () =>
    expect(shrinkPlan(1200, 800, 512_000)).toBeNull());

  it('scales the longest side to 1200', () => {
    expect(shrinkPlan(2400, 1200, 10)).toEqual({ width: 1200, height: 600 });
    expect(shrinkPlan(600, 3000, 10)).toEqual({ width: 240, height: 1200 });
  });

  it('re-encodes a heavy file at its own size', () =>
    expect(shrinkPlan(800, 600, 512_001)).toEqual({
      width: 800,
      height: 600,
    }));

  it('never produces an empty side', () =>
    expect(shrinkPlan(10000, 3, 10)).toEqual({ width: 1200, height: 1 }));

  it('prefers WebP, then PNG for a PNG source, else JPEG', () => {
    const webp = (type: string) => `data:${type};base64,x`;
    const noWebp = (type: string) =>
      `data:${type === 'image/webp' ? 'image/png' : type};base64,x`;
    expect(encodePicture(webp, 'image/png')).toMatch(/^data:image\/webp/);
    expect(encodePicture(noWebp, 'image/png')).toMatch(/^data:image\/png/);
    expect(encodePicture(noWebp, 'image/gif')).toMatch(/^data:image\/jpeg/);
  });
});
