<template>
  <ObjectScoresForm v-model="component" :name="choice.name" />
</template>

<script setup lang="ts">
import ObjectScoresForm from '~/components/editor/screens/content/object/ObjectScoresForm.vue';
import type { ChoiceObject } from '~/lib/types/v2/objects';
import { ComponentType } from '~/lib/types/v2/objects/components/choice';

const choice = defineModel<ChoiceObject>({ required: true });

// The form changes the component's fields, never the component itself.
const component = computed({
  get: () => choice.value.components[ComponentType.Scores]!,
  set: (value) => {
    choice.value.components[ComponentType.Scores] = value;
  },
});
</script>
