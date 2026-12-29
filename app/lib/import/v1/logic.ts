import { P, match } from 'ts-pattern';

import type { ConditionTerm } from '~/lib/types/v2/condition';

const MAX_ATOMS = 10;

type Values = ReadonlyMap<string, boolean>;

/**
 * The yes/no questions a term is made of. Each is treated as independent of the
 * others, so what holds in every assignment holds in every build.
 */
function atomsOf(term: ConditionTerm): string[] {
  return match(term)
    .with({ allOf: P.select() }, (terms) => terms.flatMap(atomsOf))
    .with({ anyOf: P.select() }, (terms) => terms.flatMap(atomsOf))
    .with({ not: P.select() }, atomsOf)
    .with({ if: P._ }, (branch) =>
      [branch.if, branch.then, branch.else]
        .filter((child) => child !== undefined)
        .flatMap(atomsOf),
    )
    .with({ isSelected: P.string }, (t) => [`choice:${t.isSelected}`])
    .with({ isNotSelected: P.string }, (t) => [`choice:${t.isNotSelected}`])
    .with({ isSet: P.string }, (t) => [`variable:${t.isSet}`])
    .with({ compare: P._ }, (t) => [`compare:${JSON.stringify(t.compare)}`])
    .with({ always: true }, () => [])
    .exhaustive();
}

function evaluate(term: ConditionTerm, values: Values): boolean {
  const test = (child: ConditionTerm) => evaluate(child, values);

  return match(term)
    .with({ allOf: P.select() }, (terms) => terms.every(test))
    .with({ anyOf: P.select() }, (terms) => terms.some(test))
    .with({ not: P.select() }, (inner) => !test(inner))
    .with({ if: P._ }, (branch) => {
      if (test(branch.if)) return test(branch.then);
      return branch.else === undefined || test(branch.else);
    })
    .with({ isSelected: P.string }, (t) =>
      values.get(`choice:${t.isSelected}`)!,
    )
    .with(
      { isNotSelected: P.string },
      (t) => !values.get(`choice:${t.isNotSelected}`),
    )
    .with({ isSet: P.string }, (t) => values.get(`variable:${t.isSet}`)!)
    .with({ compare: P._ }, (t) =>
      values.get(`compare:${JSON.stringify(t.compare)}`)!,
    )
    .with({ always: true }, () => true)
    .exhaustive();
}

/**
 * One row per assignment of the atoms, one column per term. `null` when there
 * are too many atoms to try them all.
 */
export function truthTable(terms: ConditionTerm[]): boolean[][] | null {
  const atoms = [...new Set(terms.flatMap(atomsOf))];
  if (atoms.length > MAX_ATOMS) return null;

  return Array.from({ length: 2 ** atoms.length }, (_, row) => {
    const values = new Map(
      atoms.map((atom, bit) => [atom, (row & (1 << bit)) !== 0]),
    );
    return terms.map((term) => evaluate(term, values));
  });
}
