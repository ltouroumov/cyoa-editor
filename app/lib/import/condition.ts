import { P, match } from 'ts-pattern';

import { type V1Refs, rawRefs } from '~/lib/import/v1/refs';
import type { ConditionTerm as ConditionTermV1 } from '~/lib/types/v1';
import {
  type CompareOp,
  type ConditionTerm,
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

/** The terms must all hold. `undefined` when they restrict nothing. */
export function toConditionTerm(
  terms: ConditionTermV1[],
  refs: V1Refs = rawRefs,
): ConditionTerm | undefined {
  function selection(id: string, selected: boolean): ConditionTerm {
    const variable = refs.variable(id);
    if (variable !== undefined) {
      const isSet = { isSet: variable };
      return selected ? isSet : { not: isSet };
    }

    const choice = refs.choice(id);
    return selected ? { isSelected: choice } : { isNotSelected: choice };
  }

  // An unknown point type counts as zero, as in the viewer.
  function scoreRef(id: string): ValueRef {
    const score = refs.score(id);
    return score === undefined ? 0 : { score };
  }

  function comparison(
    compare: [ValueRef, CompareOp, ValueRef],
    required: boolean,
  ): ConditionTerm {
    return required ? { compare } : { not: { compare } };
  }

  function buildBase(term: ConditionTermV1): ConditionTerm {
    return match(term)
      .with({ type: 'id' }, ({ required }) => ({
        allOf: extractReqIds(term).map((id) => selection(id, required)),
      }))
      .with({ type: 'or' }, ({ required, orRequired }) => ({
        anyOf: orRequired
          .map(({ req }) => req)
          .filter((id) => id !== '')
          .map((id) => selection(id, required)),
      }))
      .with({ type: 'points' }, ({ required, reqId }) => {
        const check = pointsCheck(term);
        if (check === null) return ALWAYS;

        const operator = check.operator as CompareOp;
        return comparison(
          [scoreRef(reqId), operator, check.threshold],
          required,
        );
      })
      .with({ type: 'pointCompare' }, ({ required, reqId, reqId1 }) => {
        const operator = pointCompareOperator(term) as CompareOp | null;
        if (operator === null) return ALWAYS;

        return comparison(
          [scoreRef(reqId), operator, scoreRef(reqId1!)],
          required,
        );
      })
      .with({ type: P._ }, () => ALWAYS)
      .exhaustive();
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
