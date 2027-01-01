import type { ObjectBase, ObjectType } from '~/lib/types/v2/objects/base';

export type PageType = 'main' | 'special' | 'backpack';

export interface PageObject extends ObjectBase {
  type: ObjectType.page;
  name: string;
  pageType: PageType;

  styles?: string[];
}
