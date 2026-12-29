<template>
  <span class="w-full truncate">
    {{ termText }}
  </span>
</template>

<script setup lang="ts">
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { conditionText } from '~/lib/editor/conditionText';
import type { ConditionTerm } from '~/lib/types/v2/condition';

const projectStore = useProjectStore();

const props = defineProps<{
  term: ConditionTerm;
}>();

const termText = computed(() =>
  conditionText(props.term, projectStore.getName),
);
</script>

<style scoped lang="scss"></style>
