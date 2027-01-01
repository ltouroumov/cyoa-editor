<template>
  <ObjectEditLayout
    :id="addon.id"
    v-model:name="addon.name"
    style-title="Addon Styles"
  >
    <template #header>
      <AddonHeaderForm v-model="addon" />
    </template>
    <template #components-actions>
      <AddComponentButton v-model="addon" />
    </template>
    <template #components>
      <AddonComponentsForm v-model="addon" />
    </template>
    <template #styles>
      <AddonStyleForm v-model="addon" />
    </template>
  </ObjectEditLayout>
</template>

<script setup lang="ts">
import AddonComponentsForm from '~/components/editor/screens/content/addon/AddonComponentsForm.vue';
import AddonHeaderForm from '~/components/editor/screens/content/addon/AddonHeaderForm.vue';
import AddonStyleForm from '~/components/editor/screens/content/addon/AddonStyleForm.vue';
import AddComponentButton from '~/components/editor/screens/content/object/AddComponentButton.vue';
import ObjectEditLayout from '~/components/editor/screens/content/object/ObjectEditLayout.vue';
import { useDraftObject } from '~/composables/editor/draft/useDraftObject';
import { ObjectType } from '~/lib/types/v2/objects/base';

const props = defineProps<{
  addonId: string;
}>();

const addon = useDraftObject(() => props.addonId, ObjectType.addon);
</script>
