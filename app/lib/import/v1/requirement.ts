import {
  comparisonTerm,
  selectionIds,
  selectionTerm,
  toConditionTerm,
} from '~/lib/import/condition';
import type { V1Refs } from '~/lib/import/v1/refs';
import type { ConditionTerm as V1ConditionTerm } from '~/lib/types/v1';
import { createId } from '~/lib/types/v2/id';
import {
  ConditionMode,
  ConditionType,
  type ObjectCondition,
  type RequirementTerm,
} from '~/lib/types/v2/objects/components/condition';

/** One entry of a V1 requirement list. `null` when it tests nothing. */
export function convertRequirement(
  term: V1ConditionTerm,
  refs: V1Refs,
  text: (value: string) => string = (value) => value,
): ObjectCondition | null {
  const terms = requirementTerms(term, refs);
  if (terms.length === 0) return null;

  const condition: ObjectCondition = {
    id: createId(),
    type: term.required ? ConditionType.required : ConditionType.incompatible,
    mode: conditionMode(term),
    terms,
    hidden: !term.showRequired,
  };

  const activeWhen = toConditionTerm(term.requireds, refs);
  if (activeWhen !== undefined) condition.activeWhen = activeWhen;
  if (term.beforeText) condition.beforeText = text(term.beforeText);
  if (term.afterText) condition.afterText = text(term.afterText);

  return condition;
}

function requirementTerms(
  term: V1ConditionTerm,
  refs: V1Refs,
): RequirementTerm[] {
  if (term.type === 'id' || term.type === 'or') {
    return selectionIds(term).map((id) => selectionTerm(id, refs));
  }
  if (term.type === 'points' || term.type === 'pointCompare') {
    const compare = comparisonTerm(term, refs);
    return compare === null ? [] : [compare];
  }
  return [];
}

// V1 `id` is blocked by any of its choices, V1 `or` only by all of them.
function conditionMode(term: V1ConditionTerm): ConditionMode {
  if (term.type === 'or') {
    return term.required ? ConditionMode.any : ConditionMode.all;
  }
  return term.required ? ConditionMode.all : ConditionMode.any;
}
