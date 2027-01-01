<template>
  <div class="grid grid-cols-2 gap-2 auto-rows-auto">
    <div
      v-for="entry in entries"
      :key="entry.type"
      class="flex flex-col gap-2 min-w-0 border border-surface-700 rounded p-2 has-[.col-span-2]:col-span-2"
    >
      <div class="flex flex-row justify-between items-center gap-2 min-h-8">
        <div class="text-md text-primary font-bold">{{ entry.label }}</div>
        <IconButton
          v-if="!entry.fixed"
          severity="secondary"
          icon="iconify solar--trash-bin-trash-line-duotone"
          :pt="{ button: { variant: 'text', fluid: false } }"
          :aria-label="`Remove ${entry.label}`"
          @click="removeComponent(entry.type, $event)"
        />
      </div>
      <component :is="entry.form" v-if="entry.form" v-model="object" />
      <div v-else class="text-muted-color italic">No editor yet</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { uniq } from 'ramda';
import type { Component } from 'vue';

import IconButton from '~/components/utils/IconButton.vue';
import { COMPONENT_CATALOG, detachComponent } from '~/lib/editor/components';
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
