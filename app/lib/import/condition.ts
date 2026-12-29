import { match } from 'ts-pattern';

import { type V1Refs, rawRefs } from '~/lib/import/v1/refs';
import type { ConditionTerm as ConditionTermV1 } from '~/lib/types/v1';
import {
  type CompareCondition,
  type CompareOp,
  type ConditionTerm,
  type IsSelectedCondition,
  type IsSetCondition,
  type ValueRef,
  isAllOfTerm,
  isAlwaysTerm,
  isAnyOfTerm,
} from '~/lib/types/v2/condition';
import {
  extractReqIds,
  pointCompareOperator,
  pointsCheck,
} from '~/lib/viewer/conditions';

const ALWAYS: ConditionTerm = { always: true };

/** The test that a V1 selection ID stands for, before any negation. */
export function selectionTerm(
  id: string,
  refs: V1Refs,
): IsSelectedCondition | IsSetCondition {
  const variable = refs.variable(id);
  return variable === undefined
    ? { isSelected: refs.choice(id) }
    : { isSet: variable };
}

/** The IDs an `id` or `or` term lists. */
export function selectionIds(term: ConditionTermV1): string[] {
  return term.type === 'or'
    ? term.orRequired.map(({ req }) => req).filter((id) => id !== '')
    : extractReqIds(term);
}

/**
 * The comparison a `points` or `pointCompare` term makes, before any negation.
 * `null` when it restricts nothing.
 */
export function comparisonTerm(
  term: ConditionTermV1,
  refs: V1Refs,
): CompareCondition | null {
  // An unknown point type counts as zero, as in the viewer.
  const scoreRef = (id: string): ValueRef => {
    const score = refs.score(id);
    return score === undefined ? 0 : { score };
  };

  if (term.type === 'points') {
    const check = pointsCheck(term);
    if (check === null) return null;

    const operator = check.operator as CompareOp;
    return { compare: [scoreRef(term.reqId), operator, check.threshold] };
  }

  const operator = pointCompareOperator(term) as CompareOp | null;
  if (operator === null) return null;

  return {
    compare: [scoreRef(term.reqId), operator, scoreRef(term.reqId1!)],
  };
}

/** The terms must all hold. `undefined` when they restrict nothing. */
export function toConditionTerm(
  terms: ConditionTermV1[],
  refs: V1Refs = rawRefs,
): ConditionTerm | undefined {
  function selection(id: string, selected: boolean): ConditionTerm {
    const term = selectionTerm(id, refs);
    if (selected) return term;
    return 'isSet' in term ? { not: term } : { isNotSelected: term.isSelected };
  }

  function buildBase(term: ConditionTermV1): ConditionTerm {
    const selections = () =>
      selectionIds(term).map((id) => selection(id, term.required));
    const comparison = (): ConditionTerm => {
      const compare = comparisonTerm(term, refs);
      if (compare === null) return ALWAYS;
      return term.required ? compare : { not: compare };
    };

    return match(term.type)
      .with('id', () => ({ allOf: selections() }))
      .with('or', () => ({ anyOf: selections() }))
      .with('points', 'pointCompare', comparison)
      .otherwise(() => ALWAYS);
  }

  // Nested requirements guard their parent: it is skipped when they fail.
  function buildCondition(term: ConditionTermV1): ConditionTerm {
    const base = buildBase(term);
    if (term.requireds.length === 0) return base;

    return {
      if: { allOf: term.requireds.map(buildCondition) },
      then: base,
    };
  }

  const simplified = simplify({ allOf: terms.map(buildCondition) });
  return isAlwaysTerm(simplified) ? undefined : simplified;
}

function simplify(term: ConditionTerm): ConditionTerm {
  if (isAllOfTerm(term)) {
    const terms = term.allOf
      .map(simplify)
      .filter((child) => !isAlwaysTerm(child))
      .flatMap((child) => (isAllOfTerm(child) ? child.allOf : [child]));

    if (terms.length === 0) return ALWAYS;
    return terms.length === 1 ? terms[0]! : { allOf: terms };
  }

  if (isAnyOfTerm(term)) {
    const terms = term.anyOf
      .map(simplify)
      .flatMap((child) => (isAnyOfTerm(child) ? child.anyOf : [child]));

    if (terms.length === 0 || terms.some(isAlwaysTerm)) return ALWAYS;
    return terms.length === 1 ? terms[0]! : { anyOf: terms };
  }

  if ('if' in term) {
    const condition = simplify(term.if);
    const then = simplify(term.then);
    if (isAlwaysTerm(condition)) return then;
    if (isAlwaysTerm(then)) return ALWAYS;
    return { if: condition, then };
  }

  return term;
}
