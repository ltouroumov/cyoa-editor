<template>
  <ObjectHeaderForm v-model="choice.header" />
</template>

<script setup lang="ts">
import ObjectHeaderForm from '~/components/editor/screens/content/object/ObjectHeaderForm.vue';
import type { ChoiceObject } from '~/lib/types/v2/objects';

const choice = defineModel<ChoiceObject>({ required: true });
</script>
