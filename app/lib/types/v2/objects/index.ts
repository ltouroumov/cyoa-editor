import type { ObjectType } from '~/lib/types/v2/objects/base';
import type { ButtonObject } from '~/lib/types/v2/objects/button';
import type { AddonObject, ChoiceObject } from '~/lib/types/v2/objects/choice';
import type { LayoutChildProps } from '~/lib/types/v2/objects/layout';
import type { PageObject } from '~/lib/types/v2/objects/page';
import type { RowObject } from '~/lib/types/v2/objects/row';

export type * from '~/lib/types/v2/objects/button';
export type * from '~/lib/types/v2/objects/choice';
export type * from '~/lib/types/v2/objects/page';
export type * from '~/lib/types/v2/objects/row';

export interface ChildObject {
  id: string;
  layout?: LayoutChildProps;
}

export type AnyObject =
  PageObject | RowObject | ChoiceObject | AddonObject | ButtonObject;
export type ObjectMap = {
  [ObjectType.page]: PageObject;
  [ObjectType.row]: RowObject;
  [ObjectType.choice]: ChoiceObject;
  [ObjectType.addon]: AddonObject;
  [ObjectType.button]: ButtonObject;
};
