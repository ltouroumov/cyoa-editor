<template>
  <SelectButton
    v-model="mode"
    :options="Modes"
    option-label="label"
    option-value="value"
    :allow-empty="false"
    :fluid="false"
    class="self-start"
  />
</template>

<script setup lang="ts">
import { selectionModeOf } from '~/lib/editor/selectionMode';
import type { AddonObject } from '~/lib/types/v2/objects';
import {
  ComponentType,
  type SelectionMode,
} from '~/lib/types/v2/objects/components/choice';

const addon = defineModel<AddonObject>({ required: true });

const Modes: { label: string; value: SelectionMode }[] = [
  { label: 'Automatic', value: 'auto' },
  { label: 'Player toggles', value: 'manual' },
];

const mode = computed({
  get: () => selectionModeOf(addon.value.components),
  set: (value: SelectionMode) => {
    addon.value.components[ComponentType.SelectionMode] = {
      type: ComponentType.SelectionMode,
      mode: value,
    };
  },
});
</script>
