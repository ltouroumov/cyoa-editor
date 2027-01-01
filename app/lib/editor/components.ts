/** What each component is called, what can have it and what it starts as. */
import { ObjectType } from '~/lib/types/v2/objects/base';
import {
  BUTTON_ACTIONS,
  type ComponentMap,
  ComponentType,
} from '~/lib/types/v2/objects/components/choice';
import { ConditionMode } from '~/lib/types/v2/objects/components/condition';

export type ComponentEntry<T extends ComponentType> = {
  label: string;
  on: readonly ObjectType[];
  /** Always shown by its screen: never added or removed. */
  fixed?: boolean;
  create: () => NonNullable<ComponentMap[T]>;
};

const { row, choice, addon, button } = ObjectType;

// The order is that of the menu.
export const COMPONENT_CATALOG: {
  [T in ComponentType]: ComponentEntry<T>;
} = {
  [ComponentType.Scores]: {
    label: 'Scores',
    on: [choice, addon],
    create: () => ({ type: ComponentType.Scores, scores: [] }),
  },
  [ComponentType.Requirements]: {
    label: 'Requirements',
    on: [choice, addon, button],
    create: () => ({
      type: ComponentType.Requirements,
      requirements: [],
      mode: ConditionMode.all,
    }),
  },
  [ComponentType.Visibility]: {
    label: 'Visibility',
    on: [choice, addon, button],
    // Always holds, and unlike `always` the condition editor can change it.
    create: () => ({
      type: ComponentType.Visibility,
      condition: { allOf: [] },
    }),
  },
  [ComponentType.SelectionMode]: {
    label: 'Selection mode',
    on: [addon],
    // An absent one means `auto`.
    fixed: true,
    create: () => ({ type: ComponentType.SelectionMode, mode: 'auto' }),
  },
  [ComponentType.MultiSelect]: {
    label: 'Multi-select',
    on: [choice],
    create: () => ({ type: ComponentType.MultiSelect }),
  },
  [ComponentType.DisplayOnly]: {
    label: 'Display only',
    on: [choice],
    create: () => ({ type: ComponentType.DisplayOnly }),
  },
  [ComponentType.ImageUpload]: {
    label: 'Image upload',
    on: [choice],
    create: () => ({ type: ComponentType.ImageUpload }),
  },
  [ComponentType.DrawWeight]: {
    label: 'Draw weight',
    on: [choice],
    create: () => ({ type: ComponentType.DrawWeight, weight: 100 }),
  },
  [ComponentType.Groups]: {
    label: 'Groups',
    on: [choice, row],
    create: () => ({ type: ComponentType.Groups, groupIds: [] }),
  },
  [ComponentType.Grants]: {
    label: 'Grants',
    on: [choice],
    create: () => ({ type: ComponentType.Grants, targets: [] }),
  },
  [ComponentType.Granted]: {
    label: 'Granted',
    on: [choice],
    create: () => ({ type: ComponentType.Granted, when: { allOf: [] } }),
  },
  [ComponentType.Excludes]: {
    label: 'Excludes',
    on: [choice],
    create: () => ({ type: ComponentType.Excludes, targets: [] }),
  },
  [ComponentType.AdjustLimit]: {
    label: 'Adjust limit',
    on: [choice],
    create: () => ({ type: ComponentType.AdjustLimit, limits: [] }),
  },
  [ComponentType.MultiplyScore]: {
    label: 'Multiply score',
    on: [choice],
    create: () => ({ type: ComponentType.MultiplyScore, factors: [] }),
  },
  [ComponentType.BackpackView]: {
    label: 'Backpack view',
    on: [row],
    create: () => ({ type: ComponentType.BackpackView }),
  },
  [ComponentType.Draw]: {
    label: 'Draw action',
    on: [button],
    create: () => ({ type: ComponentType.Draw, count: 1 }),
  },
  [ComponentType.RollScore]: {
    label: 'Roll score action',
    on: [button],
    create: () => ({
      type: ComponentType.RollScore,
      scoreId: '',
      min: 0,
      max: 0,
    }),
  },
  [ComponentType.Toggle]: {
    label: 'Toggle action',
    on: [button],
    create: () => ({ type: ComponentType.Toggle, variableId: '' }),
  },
  [ComponentType.Reset]: {
    label: 'Reset action',
    on: [button],
    create: () => ({ type: ComponentType.Reset }),
  },
};

/** In catalog order. */
export function addableComponents(
  objectType: ObjectType,
  components: ComponentMap,
): ComponentType[] {
  const hasAction = BUTTON_ACTIONS.some((type) => type in components);
  return (Object.keys(COMPONENT_CATALOG) as ComponentType[]).filter((type) => {
    const { on, fixed } = COMPONENT_CATALOG[type];
    if (fixed || type in components || !on.includes(objectType)) return false;
    return !(hasAction && BUTTON_ACTIONS.includes(type));
  });
}

/** Keeps the component if it is already there. */
export function attachComponent(
  components: ComponentMap,
  type: ComponentType,
): void {
  if (type in components) return;
  Object.assign(components, { [type]: COMPONENT_CATALOG[type].create() });
}

export function detachComponent(
  components: ComponentMap,
  type: ComponentType,
): void {
  if (COMPONENT_CATALOG[type].fixed) return;
  Reflect.deleteProperty(components, type);
}
