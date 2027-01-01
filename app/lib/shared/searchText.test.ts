import { describe, expect, it } from 'vitest';

import {
  foldDiacritics,
  normalizeProjectText,
  normalizeSearchText,
  sanitizeString,
  visibleText,
} from './searchText';

describe('foldDiacritics', () => {
  it('strips macron from ō', () => {
    expect(foldDiacritics('Mangekyō')).toBe('Mangekyo');
  });

  it('strips acute accent from é', () => {
    expect(foldDiacritics('café')).toBe('cafe');
  });

  it('strips multiple diacritics', () => {
    expect(foldDiacritics('naïve résumé')).toBe('naive resume');
  });

  it('leaves plain ASCII unchanged', () => {
    expect(foldDiacritics('hello world')).toBe('hello world');
  });

  it('leaves non-Latin characters unchanged', () => {
    expect(foldDiacritics('東京')).toBe('東京');
  });

  it('returns empty string unchanged', () => {
    expect(foldDiacritics('')).toBe('');
  });
});

describe('sanitizeString', () => {
  it('still normalizes em-dash to hyphen', () => {
    expect(sanitizeString('hello\u2013world')).toBe('hello-world');
  });
});

describe('normalizeSearchText', () => {
  it.each(['Knight’s', "Knight's", 'Knightʼs'])('maps %s to one form', (s) => {
    expect(normalizeSearchText(s)).toBe("knight's");
  });

  it('keeps apostrophes', () => {
    expect(normalizeSearchText('Knight’s')).not.toBe('knights');
  });

  it.each(['\u2013', '\u2014', '\u2015', '\u2212'])('maps dash %s', (dash) => {
    expect(normalizeSearchText(`a${dash}b`)).toBe('a-b');
  });

  it('collapses whitespace, line breaks and non-breaking spaces', () => {
    expect(normalizeSearchText(' Fire \n\r\n\u00A0 Magic ')).toBe('fire magic');
  });

  it('folds case and diacritics', () => {
    expect(normalizeSearchText('Mangekyō')).toBe('mangekyo');
  });

  it('does not strip HTML from a query', () => {
    expect(normalizeSearchText('cost:<b>')).toBe('cost:<b>');
    expect(normalizeSearchText('cost:<10')).toBe('cost:<10');
  });
});

describe('normalizeProjectText', () => {
  it('matches the reported title with either apostrophe', () => {
    expect(normalizeProjectText('Knight’s Valor')).toContain(
      normalizeSearchText("knight's valor"),
    );
  });

  it('removes inline tags without splitting words', () => {
    expect(normalizeProjectText('Fire<b>ball</b>')).toBe('fireball');
  });

  it.each(['<br>', '<br />', '</p><p>', '</li><li>', '</h2>', '</td><td>'])(
    'keeps words apart across %s',
    (tags) => {
      expect(normalizeProjectText(`fire${tags}magic`)).toBe('fire magic');
    },
  );

  it('drops attributes, including ones containing >', () => {
    expect(
      normalizeProjectText('<span title="a>b" style=\'x\'>magic</span>'),
    ).toBe('magic');
  });

  it('drops comments', () => {
    expect(normalizeProjectText('a<!-- <b>hidden</b> -->b')).toBe('ab');
  });

  it('keeps a lone less-than', () => {
    expect(normalizeProjectText('a < b and c > d')).toBe('a < b and c > d');
  });

  it.each([undefined, null])('treats %s as empty', (value) => {
    expect(normalizeProjectText(value)).toBe('');
  });

  it('accepts a number', () => {
    expect(normalizeProjectText(42)).toBe('42');
  });
});

describe('normalizeProjectText with malformed tags', () => {
  it.each([
    ['<p class="x"">Fire 5" tall</p>', 'fire 5" tall'],
    ["<i don't>hello</i> it's <b>x</b>", "hello it's x"],
    ['<p style="color:red"">Fire magic</p>', 'fire magic'],
  ])('reads %s as a browser does', (html, text) => {
    expect(normalizeProjectText(html)).toBe(text);
  });

  it('stays fast on a long run of unclosed tags', () => {
    const start = performance.now();
    normalizeProjectText('<a'.repeat(1500));
    expect(performance.now() - start).toBeLessThan(1000);
  });
});

describe('visibleText', () => {
  it('strips tags and keeps case and accents', () => {
    expect(
      visibleText('<p>Mangekyō</p><p>Eye</p>').trim().split(/\s+/),
    ).toEqual(['Mangekyō', 'Eye']);
    expect(visibleText(undefined)).toBe('');
  });
});
