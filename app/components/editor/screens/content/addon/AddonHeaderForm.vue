<template>
  <ObjectHeaderForm v-model="addon.header" />
</template>

<script setup lang="ts">
import ObjectHeaderForm from '~/components/editor/screens/content/object/ObjectHeaderForm.vue';
import type { AddonObject } from '~/lib/types/v2/objects';

const addon = defineModel<AddonObject>({ required: true });
</script>
