import { describe, expect, it } from 'vitest';

import { withoutRemoteImages } from './remoteImages';

const styling = {
  backgroundImage: 'https://example.com/a.png',
  rowBackgroundImage: 'images/b.png',
  objectBackgroundImage: 'data:image/png;base64,AAAA',
  objectTitle: 'Arial',
};

describe('withoutRemoteImages', () => {
  it('keeps the styling untouched when remote images are allowed', () => {
    expect(withoutRemoteImages(styling, false)).toBe(styling);
  });

  it('drops background images that would be fetched', () => {
    expect(withoutRemoteImages(styling, true)).toEqual({
      backgroundImage: '',
      rowBackgroundImage: '',
      objectBackgroundImage: 'data:image/png;base64,AAAA',
      objectTitle: 'Arial',
    });
  });
});
