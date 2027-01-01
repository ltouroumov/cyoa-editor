<template>
  <div v-if="addable.length > 0">
    <Button
      variant="text"
      size="small"
      icon="iconify solar--add-circle-line-duotone"
      label="Add component"
      :fluid="false"
      @click="menu?.toggle($event)"
    />
    <Menu ref="menu" :model="menuItems" popup />
  </div>
</template>

<script setup lang="ts">
import {
  COMPONENT_CATALOG,
  addableComponents,
  attachComponent,
} from '~/lib/editor/components';
import type {
  AddonObject,
  ChoiceObject,
  RowObject,
} from '~/lib/types/v2/objects';

const object = defineModel<ChoiceObject | AddonObject | RowObject>({
  required: true,
});

const menu = ref<{ toggle(event: Event): void }>();

const addable = computed(() =>
  addableComponents(object.value.type, object.value.components),
);
const menuItems = computed(() =>
  addable.value.map((type) => ({
    label: COMPONENT_CATALOG[type].label,
    command: () => attachComponent(object.value.components, type),
  })),
);
</script>
