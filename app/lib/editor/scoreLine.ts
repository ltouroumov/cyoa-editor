import type { ConditionTerm } from '~/lib/types/v2/condition';
import { createId } from '~/lib/types/v2/id';
import type { ObjectScore, ScoreLine } from '~/lib/types/v2/score';
import { type Switch, isSwitch } from '~/lib/types/v2/switch';

/** One line a score can apply. `key` is `'default'` or a case ID. */
export type LineEntry = { key: string; when?: ConditionTerm; line: ScoreLine };

export function scoreLines({ line }: ObjectScore): LineEntry[] {
  if (!isSwitch(line)) {
    return line === null ? [] : [{ key: 'default', line }];
  }

  const entries: LineEntry[] = [];
  if (line.default !== null) {
    entries.push({ key: 'default', line: line.default });
  }
  for (const { id, when, value } of line.cases) {
    if (value !== null) entries.push({ key: id, when, line: value });
  }
  return entries;
}

export function setScoreLine(
  score: ObjectScore,
  key: string,
  value: ScoreLine,
): ObjectScore {
  const { line } = score;
  if (!isSwitch(line)) return { ...score, line: value };
  if (key === 'default') {
    return { ...score, line: { ...line, default: value } };
  }

  return {
    ...score,
    line: {
      ...line,
      cases: line.cases.map((c) => (c.id === key ? { ...c, value } : c)),
    },
  };
}

// The one case of a score that applies only under a condition.
function onlyCase({ line }: ObjectScore) {
  if (!isSwitch(line) || line.default !== null) return undefined;
  return line.cases.length === 1 ? line.cases[0] : undefined;
}

export function getActiveWhen(score: ObjectScore): ConditionTerm | undefined {
  return onlyCase(score)?.when;
}

/** A switch with alternatives has no single condition to edit. */
export function canEditActiveWhen(score: ObjectScore): boolean {
  return !isSwitch(score.line) || onlyCase(score) !== undefined;
}

export function setActiveWhen(
  score: ObjectScore,
  when: ConditionTerm | undefined,
): ObjectScore {
  if (!canEditActiveWhen(score)) return score;

  const existing = onlyCase(score);
  const value = existing ? existing.value : (score.line as ScoreLine | null);
  if (when === undefined) return { ...score, line: value };

  return {
    ...score,
    line: {
      default: null,
      cases: [{ id: existing?.id ?? createId(), when, value }],
    },
  };
}

/** A starting value on one line, for places that cannot edit its cases. */
export function defaultValueText(value: Switch<number>): string {
  if (!isSwitch(value)) return String(value);

  const count = value.cases.length;
  return `${value.default} (${count} ${count === 1 ? 'case' : 'cases'})`;
}
