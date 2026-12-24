import type { ConditionTerm } from '~/lib/types/v2/condition';
import type { ObjectBase, ObjectType } from '~/lib/types/v2/objects/base';
import type { RowHeader } from '~/lib/types/v2/objects/components/header';
import type { RowLayoutProps } from '~/lib/types/v2/objects/layout';

export type RowRequirements = {
  // Condition to display the row
  display?: ConditionTerm;
  // Condition that applies to all choices
  choices?: ConditionTerm;
  // Number of allowed choices
  allowedChoices?: number;
};

export interface RowObject extends ObjectBase {
  type: ObjectType.row;
  name: string;

  styles?: string[];
  header?: RowHeader;

  layout: RowLayoutProps;
  requirements: RowRequirements;
}
