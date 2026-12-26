import { describe, expect, it } from 'vitest';

import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import {
  createExpander,
  expandObject,
  expandRow,
  noExpand,
  resolveWordValues,
} from '~/lib/viewer/words';

const words = [
  { id: '#pet', replaceText: 'pet' },
  { id: '#god', replaceText: 'god' },
];

const changer = (word: string, phrase?: string) => ({
  textfieldIsOn: true,
  idOfTheTextfieldWord: word,
  wordChangeSelect: phrase,
  wordChangeDeselect: 'gone',
});

const objects: Record<string, unknown> = {
  a: changer('#pet', 'cat'),
  b: changer('#pet', 'dog'),
  c: changer('#nope', 'x'),
  d: changer('#god'),
  e: changer('pt', 'ignored'),
  plain: {},
};

const values = (
  selected: Record<string, number>,
  extra: Partial<Parameters<typeof resolveWordValues>[0]> = {},
) =>
  resolveWordValues({
    words,
    selected,
    points: {},
    getObject: (id) => objects[id] as ProjectObj,
    ...extra,
  });

describe('resolveWordValues', () => {
  it('uses the default phrase with nothing selected', () => {
    expect(values({})).toEqual({ '#pet': 'pet', '#god': 'god' });
  });

  it('takes the most recently selected changer', () => {
    expect(values({ a: 1, b: 1 })['#pet']).toBe('dog');
    expect(values({ b: 1, a: 1 })['#pet']).toBe('cat');
  });

  it('returns to the default once no changer is selected', () => {
    expect(values({ plain: 1 })['#pet']).toBe('pet');
  });

  it('shows the point total for a word that is a point type id', () => {
    const result = values(
      { e: 1 },
      { words: [{ id: 'pt', replaceText: 'no' }], points: { pt: -3 } },
    );
    expect(result).toEqual({ pt: '-3' });
  });

  it('does not replace a point type id that is not a word', () => {
    expect(values({}, { points: { pt: 4 } })).not.toHaveProperty('pt');
  });

  it('ignores changes to unknown words and words without an id', () => {
    const result = values(
      { c: 1, missing: 1 },
      { words: [...words, { id: '', replaceText: 'x' }] },
    );
    expect(result).toEqual({ '#pet': 'pet', '#god': 'god' });
  });

  it('tolerates missing or numeric phrases', () => {
    const odd = [
      { id: '#none' },
      { id: '#num', replaceText: 5 },
      { id: '#god', replaceText: 'god' },
    ] as never;
    expect(values({ d: 1 }, { words: odd })).toEqual({
      '#none': '',
      '#num': '5',
      '#god': '',
    });
  });

  it('is empty without words', () => {
    expect(values({ a: 1 }, { words: undefined as never })).toEqual({});
  });
});

describe('createExpander', () => {
  it('replaces every occurrence, treating tokens as plain text', () => {
    expect(createExpander({ '(x?)': 'y' })('(x?) x (x?)')).toBe('y x y');
  });

  it('prefers the longest token', () => {
    expect(createExpander({ '#a': '1', '#ab': '2' })('#ab #a')).toBe('2 1');
  });

  it('expands tokens inside phrases', () => {
    const expand = createExpander({ '#i': 'I am #realm', '#realm': 'Sky' });
    expect(expand('#i!')).toBe('I am Sky!');
  });

  it('leaves a token being expanded as written', () => {
    const expand = createExpander({ '#a': '#a', '#b': 'x #c', '#c': 'y #b' });
    expect(expand('#a')).toBe('#a');
    expect(expand('#b')).toBe('x y #b');
  });

  it('returns noExpand without words', () => {
    expect(createExpander({})).toBe(noExpand);
  });
});

describe('expanding objects and rows', () => {
  const expand = createExpander({ '#pet': 'cat' });

  it('copies an object with its titles and texts expanded', () => {
    const obj = {
      title: '#pet',
      text: 'a #pet',
      addons: [{ title: '#pet', text: '#pet' }],
    } as unknown as ProjectObj;

    expect(expandObject(obj, expand)).toMatchObject({
      title: 'cat',
      text: 'a cat',
      addons: [{ title: 'cat', text: 'cat' }],
    });
    expect(obj.title).toBe('#pet');
    expect(obj.addons[0].title).toBe('#pet');
  });

  it('tolerates null titles and texts', () => {
    const obj = {
      title: null,
      text: null,
      addons: [{ title: null, text: null }],
    } as unknown as ProjectObj;
    const row = { title: null, titleText: null } as unknown as ProjectRow;

    expect(expandObject(obj, expand)).toMatchObject({ title: '', text: '' });
    expect(expandRow(row, expand).title).toBe('');
  });

  it('copies a row with its title and text expanded', () => {
    const row = { title: '#pet', titleText: 'my #pet' } as ProjectRow;
    expect(expandRow(row, expand)).toMatchObject({
      title: 'cat',
      titleText: 'my cat',
    });
    expect(row.title).toBe('#pet');
  });
});
