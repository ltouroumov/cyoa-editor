<template>
  <ObjectStyleForm v-model="addon.styles" :target="StyleTarget.addon" />
</template>

<script setup lang="ts">
import ObjectStyleForm from '~/components/editor/screens/content/object/ObjectStyleForm.vue';
import type { AddonObject } from '~/lib/types/v2/objects';
import { StyleTarget } from '~/lib/types/v2/styles';

const addon = defineModel<AddonObject>({ required: true });
</script>
