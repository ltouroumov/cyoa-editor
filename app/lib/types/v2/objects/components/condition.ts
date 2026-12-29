import type {
  CompareCondition,
  ConditionTerm,
  IsSelectedCondition,
  IsSetCondition,
} from '~/lib/types/v2/condition';

export enum ConditionType {
  required = 'required',
  incompatible = 'incompatible',
}

export enum ConditionMode {
  any = 'any',
  all = 'all',
}

/** One thing a requirement asks of the player. */
export type RequirementTerm =
  IsSelectedCondition | IsSetCondition | CompareCondition;

export type ObjectCondition = {
  id: string;
  type: ConditionType;
  mode: ConditionMode;
  terms: RequirementTerm[];
  activeWhen?: ConditionTerm;

  hidden?: boolean;
  beforeText?: string;
  afterText?: string;
  termText?: string;
};
