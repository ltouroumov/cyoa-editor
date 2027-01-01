import type { ConditionTerm } from '~/lib/types/v2/condition';
import type { ObjectBase, ObjectType } from '~/lib/types/v2/objects/base';

export type PageType = 'main' | 'special' | 'backpack';

export type PageRequirements = {
  // Condition to display the page
  display?: ConditionTerm;
  // Condition that applies to all its choices
  choices?: ConditionTerm;
};

export interface PageObject extends ObjectBase {
  type: ObjectType.page;
  name: string;
  pageType: PageType;

  styles?: string[];
  requirements: PageRequirements;
}
