import type { ObjectBase, ObjectType } from '~/lib/types/v2/objects/base';
import type { ComponentMap } from '~/lib/types/v2/objects/components/choice';
import type { ChoiceHeader } from '~/lib/types/v2/objects/components/header';

/** A child of a row that acts when pressed. Has exactly one action component. */
export interface ButtonObject extends ObjectBase {
  type: ObjectType.button;
  name: string;

  styles?: string[];
  header: ChoiceHeader;
  components: ComponentMap;
}
