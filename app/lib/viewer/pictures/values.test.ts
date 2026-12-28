import { describe, expect, it } from 'vitest';

import {
  displayedImage,
  exportablePictures,
  isPictureValue,
  readPictures,
} from '~/lib/viewer/pictures/values';

describe('picture values', () => {
  it('accepts links and raster data URLs only', () => {
    for (const ok of [
      'https://x/a.png',
      'HTTP://x/a',
      'data:image/png;base64,AAAA',
      'data:image/webp;base64,AA+/==',
    ])
      expect(isPictureValue(ok)).toBe(true);
    for (const bad of [
      '',
      'a.png',
      'javascript:alert(1)',
      'data:text/html;base64,AA',
      'data:image/svg+xml;base64,AA',
      'data:image/png,AA',
      5,
      null,
    ])
      expect(isPictureValue(bad)).toBe(false);
  });

  it('reads only the valid entries', () => {
    expect(readPictures({ a: 'https://x/a', b: 'javascript:1' })).toEqual({
      a: 'https://x/a',
    });
    expect(readPictures('nope')).toEqual({});
    expect(readPictures(['https://x/a'])).toEqual({});
  });

  it('leaves files out unless asked', () => {
    const all = { a: 'https://x/a', b: 'data:image/png;base64,AA' };
    expect(exportablePictures(all, false)).toEqual({ a: 'https://x/a' });
    expect(exportablePictures(all, true)).toEqual(all);
  });

  it('shows the player picture without the author tooltip', () => {
    const own = { image: 'own.png', imageIsUrl: false, imageLink: '' };
    const obj = { ...own, imageSourceTooltip: 'by X' };
    expect(displayedImage(obj, undefined)).toBe(obj);
    expect(displayedImage(obj, 'https://x/a')).toEqual({
      ...own,
      image: 'https://x/a',
      imageSourceTooltip: '',
      isPlayerPicture: true,
    });
  });
});
