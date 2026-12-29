import { P, match } from 'ts-pattern';

import type { ConditionTerm, ValueRef } from '~/lib/types/v2/condition';

type GetName = (id: string) => string;

/** A condition on one line, for places that only show it. */
export function conditionText(term: ConditionTerm, getName: GetName): string {
  const name = (id: string) => `"${getName(id)}"`;
  const write = (child: ConditionTerm) => conditionText(child, getName);
  const value = (ref: ValueRef): string => {
    if (typeof ref === 'number') return String(ref);
    return 'score' in ref ? name(ref.score) : `count(${name(ref.count)})`;
  };

  return match(term)
    .with(
      { allOf: P.select() },
      (terms) => `all(${terms.map(write).join(', ')})`,
    )
    .with(
      { anyOf: P.select() },
      (terms) => `any(${terms.map(write).join(', ')})`,
    )
    .with({ isSelected: P.string }, ({ isSelected }) => name(isSelected))
    .with(
      { isNotSelected: P.string },
      ({ isNotSelected }) => `not(${name(isNotSelected)})`,
    )
    .with({ isSet: P.string }, ({ isSet }) => `set(${name(isSet)})`)
    .with({ compare: P.select() }, ([left, operator, right]) => {
      return `${value(left)} ${operator} ${value(right)}`;
    })
    .with({ not: P.select() }, (inner) => `not(${write(inner)})`)
    .with({ if: P._ }, (branch) => {
      const terms = [branch.if, branch.then];
      if (branch.else !== undefined) terms.push(branch.else);
      return `if(${terms.map(write).join(', ')})`;
    })
    .with({ always: true }, () => 'always')
    .exhaustive();
}
