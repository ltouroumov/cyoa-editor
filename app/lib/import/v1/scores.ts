import { toConditionTerm } from '~/lib/import/condition';
import { truthTable } from '~/lib/import/v1/logic';
import type { V1Refs } from '~/lib/import/v1/refs';
import type { Warn } from '~/lib/import/warnings';
import type { Score as V1Score } from '~/lib/types/v1';
import type { ConditionTerm } from '~/lib/types/v2/condition';
import { createId } from '~/lib/types/v2/id';
import {
  type ObjectScore,
  type ScoreLine,
  ScoreType,
} from '~/lib/types/v2/score';

type Entry = { line: ScoreLine; when?: ConditionTerm; hidden: boolean };
type ConditionalEntry = Entry & { when: ConditionTerm };

/** The scores of one choice, with defaults and their inverses folded. */
export function convertScores(
  scores: V1Score[],
  refs: V1Refs,
  warn: Warn,
  objectId: string,
): ObjectScore[] {
  const entries = scores.flatMap((score): Entry[] => {
    const scoreId = refs.score(score.id);
    if (scoreId === undefined) {
      warn({
        code: 'missing-reference',
        objectId,
        message: `The score "${label(score)}" has no point type that exists ("${score.id}"), and was dropped.`,
      });
      return [];
    }

    return [
      {
        line: convertLine(score, scoreId),
        when: toConditionTerm(score.requireds, refs),
        hidden: score.showScore === false,
      },
    ];
  });

  const groups = Map.groupBy(entries, (entry) => entry.line.scoreId);
  const folded = new Map<string, ObjectScore | null>();
  for (const [scoreId, group] of groups) {
    folded.set(scoreId, fold(group, warn, objectId));
  }

  const emitted = new Set<string>();
  return entries.flatMap((entry) => {
    const { scoreId } = entry.line;
    const combined = folded.get(scoreId);
    if (!combined) return [toObjectScore(entry)];
    if (emitted.has(scoreId)) return [];

    emitted.add(scoreId);
    return [combined];
  });
}

/** The line as V1 writes it on the choice. */
const label = ({ beforeText, value, afterText }: V1Score): string =>
  [beforeText, value, afterText].filter(Boolean).join(' ');

function convertLine(score: V1Score, scoreId: string): ScoreLine {
  const value = Number.parseInt(score.value) || 0;
  const line: ScoreLine = {
    scoreId,
    type: value > 0 ? ScoreType.Cost : ScoreType.Gain,
    value: Math.abs(value),
  };
  if (score.beforeText) line.beforeText = score.beforeText;
  if (score.afterText) line.afterText = score.afterText;
  return line;
}

function toObjectScore({ line, when, hidden }: Entry): ObjectScore {
  const score: ObjectScore = {
    id: createId(),
    line:
      when === undefined
        ? line
        : { default: null, cases: [{ id: createId(), when, value: line }] },
  };
  if (hidden) score.hidden = true;
  return score;
}

const isConditional = (entry: Entry): entry is ConditionalEntry =>
  entry.when !== undefined;

const countSelected = (term: ConditionTerm): number =>
  JSON.stringify(term).split('"isSelected"').length - 1;

/**
 * V1 writes "10, but 5 with A" as two scores with inverse conditions. When one
 * entry holds exactly when none of the others do, it is their default.
 */
function fold(
  group: Entry[],
  warn: Warn,
  objectId: string,
): ObjectScore | null {
  if (group.length < 2 || !group.every(isConditional)) return null;
  if (group.some((entry) => entry.hidden !== group[0]!.hidden)) return null;

  const table = truthTable(group.map((entry) => entry.when));
  if (table === null) return null;

  const [fallback] = group
    .filter((_, index) =>
      table.every(
        (row) => row[index] === !row.some((holds, i) => i !== index && holds),
      ),
    )
    .sort((a, b) => countSelected(a.when) - countSelected(b.when));
  if (fallback === undefined) return null;

  const fallbackIndex = group.indexOf(fallback);
  const overlaps = table.some(
    (row) => row.filter((holds, i) => i !== fallbackIndex && holds).length > 1,
  );
  if (overlaps) {
    warn({
      code: 'score-overlap',
      objectId,
      message:
        'Several conditional scores can apply at once. V1 adds them; only the first now counts.',
    });
  }

  const score: ObjectScore = {
    id: createId(),
    line: {
      default: fallback.line,
      cases: group
        .filter((entry) => entry !== fallback)
        .map(({ when, line }) => ({ id: createId(), when, value: line })),
    },
  };
  if (fallback.hidden) score.hidden = true;
  return score;
}
