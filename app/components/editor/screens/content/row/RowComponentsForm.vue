<template>
  <ObjectComponentsForm v-model="row" :forms="{}" />
</template>

<script setup lang="ts">
import ObjectComponentsForm from '~/components/editor/screens/content/object/ObjectComponentsForm.vue';
import type { RowObject } from '~/lib/types/v2/objects';

const row = defineModel<RowObject>({ required: true });
</script>
