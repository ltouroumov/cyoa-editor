import { pointCompareOperator, pointsCheck } from './conditions';

import type { ConditionTerm } from '~/lib/types/v1';

export type RequirementNames = {
  // `null` for a requirement that has nothing to show.
  requirementName: (id: string) => string | null;
  pointTypeName: (id: string) => string | undefined;
};

const SYMBOLS: Record<string, string> = { '>=': '≥', '==': '=', '<=': '≤' };
const symbol = (operator: string): string => SYMBOLS[operator] ?? operator;

const choiceList = (names: string[]): string =>
  names.reduce((list, name, idx) => {
    if (idx === 0) return name;
    return `${list}${idx === names.length - 1 ? ', or ' : ', '}${name}`;
  }, '');

const requirementBody = (
  term: ConditionTerm,
  { requirementName, pointTypeName }: RequirementNames,
): string | null => {
  const pointType = (id: string) => pointTypeName(id) ?? '???';

  switch (term.type) {
    case 'id':
      return requirementName(term.reqId);
    case 'or': {
      const ids = term.orRequired.map(({ req }) => req).filter(Boolean);
      const names = ids.map(requirementName).filter((name) => name !== null);
      return ids.length > 0 && names.length === 0 ? null : choiceList(names);
    }
    case 'points': {
      const check = pointsCheck(term);
      if (check === null) return null;
      return `${pointType(term.reqId)} ${symbol(check.operator)} ${check.threshold}`;
    }
    case 'pointCompare': {
      const operator = pointCompareOperator(term);
      if (operator === null) return null;
      return `${pointType(term.reqId)} ${symbol(operator)} ${pointType(term.reqId1)}`;
    }
    default:
      return null;
  }
};

/** The line describing a requirement, or `null` when there is none to show. */
export const requirementText = (
  term: ConditionTerm,
  names: RequirementNames,
  showAlways?: boolean,
): string | null => {
  const body = requirementBody(term, names);
  if (body === null) return null;

  const prefix =
    !term.required && showAlways
      ? 'Incompatible: '
      : term.beforeText
        ? `${term.beforeText.trim()} `
        : '';
  const suffix = term.afterText ? ` ${term.afterText.trim()}` : '';

  return `${prefix}${body}${suffix}`;
};
