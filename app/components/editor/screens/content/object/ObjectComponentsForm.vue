<template>
  <div class="grid grid-cols-2 gap-2 auto-rows-auto">
    <template v-for="entry in entries" :key="entry.key">
      <component :is="entry.form" v-model="object" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { uniq, values } from 'ramda';
import type { Component } from 'vue';

import type { AddonObject, ChoiceObject } from '~/lib/types/v2/objects';
import type {
  BaseComponent,
  ComponentType,
} from '~/lib/types/v2/objects/components/choice';

const object = defineModel<ChoiceObject | AddonObject>({ required: true });
const props = defineProps<{
  /** The form of each component that has one, editing the whole object. */
  forms: Partial<Record<ComponentType, Component>>;
  /** Shown first, whether or not the object has them. */
  always?: ComponentType[];
}>();

const entries = computed(() => {
  const components = values(
    object.value.components,
  ) as BaseComponent<ComponentType>[];
  const types = uniq([
    ...(props.always ?? []),
    ...components.map(({ type }) => type),
  ]);
  return types.flatMap((type) => {
    const form = props.forms[type];
    return form ? [{ key: type, form }] : [];
  });
});
</script>
