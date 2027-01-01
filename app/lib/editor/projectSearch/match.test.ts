import { describe, expect, it } from 'vitest';

import type { SearchEntry } from '~/lib/editor/projectSearch/entries';
import { indexEntries, searchEntries } from '~/lib/editor/projectSearch/match';

const entry = (id: string, name: string, ...text: string[]): SearchEntry => ({
  id,
  kind: 'choice',
  label: name,
  names: [name],
  text,
});

const entries = [
  entry(
    'c1',
    'Dragon Blood',
    '<p>You can breathe <b>dragon</b> fire once a day</p>',
  ),
  entry('c2', 'Old Dragon Fire'),
  entry('c3', 'Dragon Fire Breath'),
  entry('c4', 'Dragon Fire'),
  entry('c5', 'Knight’s Valor'),
];

const search = (q: string, limit?: number, from = entries) =>
  searchEntries(indexEntries(from), q, limit);

describe('searchEntries', () => {
  it('ranks exact names, then prefixes, then the rest', () => {
    expect(search('dragon fire').names.map((h) => h.id)).toEqual([
      'c4',
      'c3',
      'c2',
    ]);
    expect(search('fire dragon').nameCount).toBe(3);
  });

  it('lists other matches as text matches, with a snippet', () => {
    expect(search('dragon fire').text).toEqual([
      {
        id: 'c1',
        kind: 'choice',
        label: 'Dragon Blood',
        snippet: 'You can breathe dragon fire once a day',
      },
    ]);
  });

  it('cleans the query and the names alike, and finds ids', () => {
    expect(search("knight's").names[0]!.id).toBe('c5');
    expect(search('c4').names.map((h) => h.id)).toEqual(['c4']);
  });

  it('limits each list and counts the rest', () => {
    const limited = search('dragon', 1);
    expect([
      limited.names.length,
      limited.nameCount,
      limited.textCount,
    ]).toEqual([1, 4, 0]);
  });

  it.each(['', '   '])('finds nothing for "%s"', (q) => {
    expect(search(q).nameCount + search(q).textCount).toBe(0);
  });

  it.each(['(', '*', '[a-'])('takes %s literally', (q) => {
    expect(search(q).nameCount).toBe(0);
    expect(search(q, 50, [entry('x', `a ${q} b`)]).nameCount).toBe(1);
  });

  it('cuts a snippet around the first matching word', () => {
    const words = Array.from({ length: 40 }, (_, i) => `w${i}`).join(' ');
    expect(search('w20', 50, [entry('x', 'X', words)]).text[0]!.snippet).toBe(
      '…w16 w17 w18 w19 w20 w21 w22 w23 w24 w25 w26 w27 w28 w29 w30…',
    );
  });

  it('caps a long snippet', () => {
    const long = '(x) ' + 'y'.repeat(300);
    const { snippet } = search('(x)', 50, [entry('x', 'X', long)]).text[0]!;
    expect(snippet).toHaveLength(121);
    expect(snippet!.endsWith('…')).toBe(true);
  });

  // As the editor's rich-text field saves it: entities for spaces and quotes.
  const saved =
    '<p>The&nbsp;old&nbsp;knight&#39;s&nbsp;sword&nbsp;&amp;&nbsp;shield&nbsp;' +
    'lie&nbsp;deep&nbsp;under&nbsp;the&nbsp;hill&nbsp;with&nbsp;a&nbsp;' +
    '&quot;treasure&quot;.</p>';

  it('reads the entities of saved rich text', () => {
    const from = [entry('x', 'X', saved)];
    for (const q of ["knight's", 'sword & shield', '"treasure"']) {
      expect(search(q, 50, from).textCount).toBe(1);
    }
    for (const q of ['nbsp', '39', 'quot']) {
      expect(search(q, 50, from).textCount).toBe(0);
    }
    expect(search('treasure', 50, from).text[0]!.snippet).toBe(
      '…the hill with a "treasure".',
    );
  });

  it('decodes each entity once, and keeps unknown ones', () => {
    const from = [entry('x', 'X', '&amp;lt; &bogus; &#x110000; &#x41;bc')];
    for (const q of ['&lt;', '&bogus;', '&#x110000;', 'abc']) {
      expect(search(q, 50, from).textCount).toBe(1);
    }
  });
});
