<template>
  <ObjectComponentsForm
    v-model="addon"
    :forms="forms"
    :always="[ComponentType.SelectionMode]"
  />
</template>

<script setup lang="ts">
import ObjectComponentsForm from '~/components/editor/screens/content/object/ObjectComponentsForm.vue';
import type { AddonObject } from '~/lib/types/v2/objects';
import { ComponentType } from '~/lib/types/v2/objects/components/choice';

const addon = defineModel<AddonObject>({ required: true });

const forms = {
  [ComponentType.SelectionMode]: defineAsyncComponent(
    () => import('./components/AddonSelectionModeForm.vue'),
  ),
  [ComponentType.Visibility]: defineAsyncComponent(
    () => import('./components/AddonVisibilityForm.vue'),
  ),
  [ComponentType.Requirements]: defineAsyncComponent(
    () => import('./components/AddonRequirementsForm.vue'),
  ),
  [ComponentType.Scores]: defineAsyncComponent(
    () => import('./components/AddonScoreForm.vue'),
  ),
};
</script>
