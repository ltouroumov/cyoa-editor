export type AlwaysCondition = { always: true };
export type IsSelectedCondition = { isSelected: string };
export type IsNotSelectedCondition = { isNotSelected: string };

export type AllOfCondition = { allOf: ConditionTerm[] };
export type AnyOfCondition = { anyOf: ConditionTerm[] };

/** A number, a score total, or the pick count of a choice, row or group. */
export type ValueRef = number | { score: string } | { count: string };
export type CompareOp = '>' | '>=' | '==' | '!=' | '<=' | '<';

export type CompareCondition = { compare: [ValueRef, CompareOp, ValueRef] };
/** Holds when the toggle variable is set. */
export type IsSetCondition = { isSet: string };
export type NotCondition = { not: ConditionTerm };
/** Without `else`, a failing `if` makes the whole term hold. */
export type IfCondition = {
  if: ConditionTerm;
  then: ConditionTerm;
  else?: ConditionTerm;
};

export type ConditionTerm =
  | AllOfCondition
  | AnyOfCondition
  | AlwaysCondition
  | IsSelectedCondition
  | IsNotSelectedCondition
  | CompareCondition
  | IsSetCondition
  | NotCondition
  | IfCondition;

export function isAllOfTerm(term: ConditionTerm): term is AllOfCondition {
  return 'allOf' in term;
}

export function isAnyOfTerm(term: ConditionTerm): term is AnyOfCondition {
  return 'anyOf' in term;
}

export function isSelectedTerm(
  term: ConditionTerm,
): term is IsSelectedCondition {
  return 'isSelected' in term;
}

export function isNotSelectedTerm(
  term: ConditionTerm,
): term is IsNotSelectedCondition {
  return 'isNotSelected' in term;
}

export function isAlwaysTerm(term: ConditionTerm): term is AlwaysCondition {
  return 'always' in term && term.always;
}
