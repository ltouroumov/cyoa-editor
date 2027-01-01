<template>
  <ObjectScoresForm v-model="component" :name="addon.name" />
</template>

<script setup lang="ts">
import ObjectScoresForm from '~/components/editor/screens/content/object/ObjectScoresForm.vue';
import type { AddonObject } from '~/lib/types/v2/objects';
import { ComponentType } from '~/lib/types/v2/objects/components/choice';

const addon = defineModel<AddonObject>({ required: true });

// The form changes the component's fields, never the component itself.
const component = computed({
  get: () => addon.value.components[ComponentType.Scores]!,
  set: (value) => {
    addon.value.components[ComponentType.Scores] = value;
  },
});
</script>
