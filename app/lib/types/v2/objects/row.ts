import type { ConditionTerm } from '~/lib/types/v2/condition';
import type { ObjectBase, ObjectType } from '~/lib/types/v2/objects/base';
import type { ComponentMap } from '~/lib/types/v2/objects/components/choice';
import type { RowHeader } from '~/lib/types/v2/objects/components/header';
import type { RowLayoutProps } from '~/lib/types/v2/objects/layout';
import type { Switch } from '~/lib/types/v2/switch';

export type RowRequirements = {
  // Condition to display the row
  display?: ConditionTerm;
  // Condition that applies to all choices
  choices?: ConditionTerm;
  // `true` or absent is unlimited, `false` allows no picks
  allowedChoices?: Switch<boolean | number>;
};

export interface RowObject extends ObjectBase {
  type: ObjectType.row;
  name: string;

  styles?: string[];
  header?: RowHeader;

  layout: RowLayoutProps;
  requirements: RowRequirements;
  components: ComponentMap;
}
