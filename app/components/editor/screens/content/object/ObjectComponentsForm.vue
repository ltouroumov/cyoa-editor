<template>
  <div class="flex flex-col gap-2">
    <div class="grid grid-cols-2 gap-2 auto-rows-auto">
      <div
        v-for="entry in entries"
        :key="entry.type"
        class="flex flex-row gap-1 items-start has-[.col-span-2]:col-span-2"
      >
        <div class="flex flex-col grow min-w-0">
          <component :is="entry.form" v-if="entry.form" v-model="object" />
          <div v-else class="border border-surface-700 rounded p-2">
            <div class="text-md text-primary font-bold">{{ entry.label }}</div>
            <div class="text-muted-color italic">No editor yet</div>
          </div>
        </div>
        <IconButton
          v-if="!entry.fixed"
          severity="secondary"
          icon="iconify solar--trash-bin-trash-line-duotone"
          class="shrink-0"
          :aria-label="`Remove ${entry.label}`"
          @click="removeComponent(entry.type, $event)"
        />
      </div>
    </div>
    <div v-if="addable.length > 0">
      <Button
        severity="secondary"
        size="small"
        icon="iconify solar--add-circle-line-duotone"
        label="Add component"
        :fluid="false"
        @click="menu?.toggle($event)"
      />
      <Menu ref="menu" :model="menuItems" popup />
    </div>
  </div>
</template>

<script setup lang="ts">
import { uniq } from 'ramda';
import type { Component } from 'vue';

import IconButton from '~/components/utils/IconButton.vue';
import {
  COMPONENT_CATALOG,
  addableComponents,
  attachComponent,
  detachComponent,
} from '~/lib/editor/components';
import type {
  AddonObject,
  ChoiceObject,
  RowObject,
} from '~/lib/types/v2/objects';
import type { ComponentType } from '~/lib/types/v2/objects/components/choice';

const object = defineModel<ChoiceObject | AddonObject | RowObject>({
  required: true,
});
const props = defineProps<{
  /** The form of each component that has one, editing the whole object. */
  forms: Partial<Record<ComponentType, Component>>;
  /** Shown first, whether or not the object has them. */
  always?: ComponentType[];
}>();

const $confirm = useConfirm();
const menu = ref<{ toggle(event: Event): void }>();

const entries = computed(() => {
  const types = uniq([
    ...(props.always ?? []),
    ...(Object.keys(object.value.components) as ComponentType[]),
  ]);
  return types.map((type) => ({
    type,
    form: props.forms[type],
    label: COMPONENT_CATALOG[type].label,
    fixed: COMPONENT_CATALOG[type].fixed,
  }));
});

const addable = computed(() =>
  addableComponents(object.value.type, object.value.components),
);
const menuItems = computed(() =>
  addable.value.map((type) => ({
    label: COMPONENT_CATALOG[type].label,
    command: () => attachComponent(object.value.components, type),
  })),
);

const removeComponent = (type: ComponentType, event: Event) => {
  $confirm.require({
    group: 'popup',
    target: event.currentTarget as HTMLElement,
    icon: 'pi pi-exclamation-triangle',
    header: `Remove ${COMPONENT_CATALOG[type].label}`,
    message: 'Remove this component?',
    rejectProps: {
      label: 'Cancel',
      severity: 'secondary',
      outlined: true,
    },
    acceptProps: {
      label: 'Delete',
    },
    accept: () => detachComponent(object.value.components, type),
  });
};
</script>
