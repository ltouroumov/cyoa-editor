import { describe, expect, it } from 'vitest';

import { STANDALONE_CSP, escapeStyleText, isScriptUrl } from './safety';

describe('saved HTML safety', () => {
  it('forbids scripts and plugins', () => {
    expect(STANDALONE_CSP).toContain("script-src 'none'");
    expect(STANDALONE_CSP).toContain("object-src 'none'");
  });
  it('keeps style text from closing its element', () => {
    const css = 'a{font-family:"</STYLE><script>x</script>"}';
    expect(escapeStyleText(css)).not.toMatch(/<\/style/i);
    expect(escapeStyleText('a>b{c:d}')).toBe('a>b{c:d}');
  });
  it.each([
    'javascript:x',
    '  JavaScript:x',
    'java\tscript:x',
    'java\nscript:x',
    '\u0001javascript:x',
  ])('knows a script address: %j', (value) => {
    expect(isScriptUrl(value)).toBe(true);
  });
  it('leaves ordinary values alone', () => {
    expect(isScriptUrl('https://h/javascript:')).toBe(false);
  });
});
