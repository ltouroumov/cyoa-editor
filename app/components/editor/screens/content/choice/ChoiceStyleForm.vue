<template>
  <ObjectStyleForm v-model="choice.styles" :target="StyleTarget.choice" />
</template>

<script setup lang="ts">
import ObjectStyleForm from '~/components/editor/screens/content/object/ObjectStyleForm.vue';
import type { ChoiceObject } from '~/lib/types/v2/objects';
import { StyleTarget } from '~/lib/types/v2/styles';

const choice = defineModel<ChoiceObject>({ required: true });
</script>
