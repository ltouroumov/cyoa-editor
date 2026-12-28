import { describe, expect, it } from 'vitest';

import { htmlImageSource, isFontUrl, rewriteCssUrls } from './sources';

const ctx = {
  isOriginLocal: false,
  hideRemoteImages: false,
  baseUrl: 'https://app/x/',
};
const data = 'data:image/png;base64,AA==';

describe('htmlImageSource', () => {
  it.each([
    [data, ctx, { kind: 'src', src: data }],
    ['https://h/a.png', ctx, { kind: 'src', src: 'https://h/a.png' }],
    ['img/a.png', ctx, { kind: 'src', src: 'https://app/x/img/a.png' }],
    ['img/a.png', { ...ctx, isOriginLocal: true }, { kind: 'cached' }],
    ['https://h/a.png', { ...ctx, hideRemoteImages: true }, { kind: 'omit' }],
    ['img/a.png', { ...ctx, hideRemoteImages: true }, { kind: 'omit' }],
    ['', ctx, { kind: 'omit' }],
  ])('%s', (image, c, expected) => {
    expect(htmlImageSource(image, c)).toEqual(expected);
  });
});

describe('rewriteCssUrls', () => {
  it('rewrites quoted and bare URLs, leaving data URLs', () => {
    const css = `a{b:url("x (1).png")}c{d:url(y.png)}e{f:url(${data})}g{h:url('#i')}`;
    expect(rewriteCssUrls(css, (u) => `https://h/${u}`)).toBe(
      `a{b:url("https://h/x (1).png")}c{d:url("https://h/y.png")}e{f:url(${data})}g{h:url('#i')}`,
    );
  });
  it('leaves url() text inside a data URL alone', () => {
    const css = `a{b:url("data:image/svg+xml,<svg fill='url(y)'/>")}`;
    expect(rewriteCssUrls(css, () => 'z')).toBe(css);
  });
  it('reads and writes escaped quotes', () => {
    const seen: string[] = [];
    const out = rewriteCssUrls('a{b:url("c\\"d")}', (u) => {
      seen.push(u);
      return u;
    });
    expect(seen).toEqual(['c"d']);
    expect(out).toBe('a{b:url("c\\"d")}');
  });
});

describe('rewriteCssUrls with a large inline image', () => {
  it.each(['"', "'"])('does not overflow the stack (%s)', (quote) => {
    const css = `a{b:url(${quote}data:image/png;base64,${'A'.repeat(12_000_000)}${quote})}`;
    expect(rewriteCssUrls(css, () => 'z').length).toBe(css.length);
  });
});

describe('isFontUrl', () => {
  it('knows fonts by extension', () => {
    expect(isFontUrl('https://h/a.woff2?v=1#x')).toBe(true);
    expect(isFontUrl('https://h/a.png')).toBe(false);
  });
});
