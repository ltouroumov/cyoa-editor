import { describe, expect, it } from 'vitest';

import { createContext } from './context';
import { obj, pointType, project, row } from './testing';
import { convertWords, createTokenizer } from './words';

const changes = (id: string, word: string, to: string) =>
  obj(id, {
    textfieldIsOn: true,
    idOfTheTextfieldWord: word,
    wordChangeSelect: to,
  });

describe('words', () => {
  it('replaces the longest token and leaves inserted references alone', () => {
    const text = createTokenizer(
      new Map([
        ['#n', 'x'],
        ['#name', '#name'],
        ['name', 'y'],
      ]),
    );
    expect(text('#name #n name')).toBe('{{#name}} {{x}} {{y}}');
  });

  it('leaves text alone when there are no words', () => {
    expect(createTokenizer(new Map())('#name')).toBe('#name');
  });

  it('builds cases from the choices that change a word', () => {
    const { ctx, warnings } = createContext(
      project({
        words: [
          { id: '#name', replaceText: 'Nobody' },
          { id: '#title', replaceText: '#name the Unknown' },
        ],
        rows: [
          row('r', [
            changes('a', '#name', 'Ada'),
            changes('b', '#name', 'Bob'),
          ]),
        ],
      }),
    );
    convertWords(ctx);

    expect(ctx.data.content.words['#name']).toMatchObject({
      name: '#name',
      value: {
        default: 'Nobody',
        cases: [
          { when: { isSelected: 'a' }, value: 'Ada' },
          { when: { isSelected: 'b' }, value: 'Bob' },
        ],
      },
    });
    expect(ctx.data.content.words['#title']!.value).toBe(
      '{{#name}} the Unknown',
    );
    expect(warnings.map((w) => w.code)).toEqual(['word-order']);
  });

  it('points a word named after a point type at its score', () => {
    const { ctx } = createContext(
      project({
        pointTypes: [pointType('pts')],
        words: [{ id: 'pts', replaceText: '' }],
      }),
    );
    convertWords(ctx);

    expect(ctx.text('You have pts')).toBe('You have {{pts}}');
    expect(ctx.data.content.words).toEqual({});
  });
});
