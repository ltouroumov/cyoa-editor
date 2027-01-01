<template>
  <ObjectComponentsForm v-model="choice" :forms="forms" />
</template>

<script setup lang="ts">
import ObjectComponentsForm from '~/components/editor/screens/content/object/ObjectComponentsForm.vue';
import type { ChoiceObject } from '~/lib/types/v2/objects';
import { ComponentType } from '~/lib/types/v2/objects/components/choice';

const choice = defineModel<ChoiceObject>({ required: true });

const forms = {
  [ComponentType.Visibility]: defineAsyncComponent(
    () => import('./components/ChoiceVisibilityForm.vue'),
  ),
  [ComponentType.Requirements]: defineAsyncComponent(
    () => import('./components/ChoiceRequirementsForm.vue'),
  ),
  [ComponentType.Scores]: defineAsyncComponent(
    () => import('./components/ChoiceScoreForm.vue'),
  ),
};
</script>
