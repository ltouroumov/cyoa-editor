import {
  type ComponentMap,
  ComponentType,
  type SelectionMode,
} from '~/lib/types/v2/objects/components/choice';

export const selectionModeOf = (components: ComponentMap): SelectionMode =>
  components[ComponentType.SelectionMode]?.mode ?? 'auto';
