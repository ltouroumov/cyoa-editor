import { beforeEach, describe, expect, it } from 'vitest';

import { rawRefs } from './refs';
import { convertScores } from './scores';

import type { ImportWarning } from '~/lib/import/warnings';
import type { ConditionTerm, Score } from '~/lib/types/v1';

const term = (reqId: string, required: boolean): ConditionTerm => ({
  id: '',
  reqId,
  orRequired: [],
  required,
  showRequired: false,
  type: 'id',
  requireds: [],
  beforeText: '',
  afterText: '',
});
const need = (id: string) => term(id, true);
const not = (id: string) => term(id, false);

const score = (
  value: string,
  requireds: ConditionTerm[],
  over: Partial<Score> = {},
): Score => ({
  id: 'p',
  value,
  requireds,
  beforeText: '',
  afterText: '',
  ...over,
});

let warnings: ImportWarning[] = [];
beforeEach(() => {
  warnings = [];
});

const run = (scores: Score[], refs = rawRefs) =>
  convertScores(scores, refs, (warning) => warnings.push(warning), 'obj');

describe('convertScores', () => {
  it('converts a plain score', () => {
    expect(run([score('5', [])])[0]!.line).toEqual({
      scoreId: 'p',
      type: 'cost',
      value: 5,
    });
    expect(run([score('-2', [])])[0]!.line).toMatchObject({
      type: 'gain',
      value: 2,
    });
  });

  it('keeps labels and hides what V1 does not show', () => {
    const [converted] = run([
      score('1', [], { beforeText: 'Cost:', showScore: false }),
    ]);
    expect(converted).toMatchObject({
      hidden: true,
      line: { beforeText: 'Cost:' },
    });
  });

  it('drops a score for an unknown point type', () => {
    const refs = { ...rawRefs, score: () => undefined };
    expect(run([score('5', [])], refs)).toEqual([]);
    expect(warnings).toMatchObject([
      { code: 'missing-reference', objectId: 'obj' },
    ]);
  });

  it('makes a conditional score a switch from nothing', () => {
    expect(run([score('5', [need('a')])])[0]!.line).toMatchObject({
      default: null,
      cases: [{ when: { isSelected: 'a' }, value: { value: 5 } }],
    });
  });

  it('folds a default and its inverse', () => {
    const [folded, ...rest] = run([
      score('5', [need('a')]),
      score('10', [not('a')]),
    ]);
    expect(rest).toEqual([]);
    expect(folded!.line).toMatchObject({
      default: { value: 10 },
      cases: [{ when: { isSelected: 'a' }, value: { value: 5 } }],
    });
    expect(warnings).toEqual([]);
  });

  it('warns when two folded cases can apply together', () => {
    expect(
      run([
        score('10', [not('a'), not('b')]),
        score('5', [need('a')]),
        score('3', [need('b')]),
      ]),
    ).toHaveLength(1);
    expect(warnings.map((w) => w.code)).toEqual(['score-overlap']);
  });

  it('leaves scores apart when none is the inverse of the rest', () => {
    expect(
      run([score('1', [need('a')]), score('2', [need('b')])]),
    ).toHaveLength(2);
    expect(run([score('1', []), score('2', [need('b')])])).toHaveLength(2);
  });

  it('does not fold a hidden score into a visible one', () => {
    expect(
      run([
        score('5', [need('a')], { showScore: false }),
        score('10', [not('a')]),
      ]),
    ).toHaveLength(2);
  });
});

describe('a score without a point type', () => {
  it('quotes the label V1 showed, so it can be restored', () => {
    const none = { ...rawRefs, score: () => undefined };

    run(
      [
        {
          id: '',
          value: '-120',
          beforeText: 'Gain:',
          afterText: 'Freedom',
          requireds: [],
        },
      ],
      none,
    );

    expect(warnings[0]?.message).toContain('"Gain: -120 Freedom"');
  });
});
