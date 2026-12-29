<template>
  <div class="flex flex-row gap-2">
    <div
      class="bg-surface-800 px-2 py-1 rounded flex flex-row gap-2 items-center flex-1"
    >
      <span class="flex-1">{{
        conditionText($props.term, $project.getName)
      }}</span>
    </div>
    <div>
      <IconButton
        icon="iconify solar--trash-bin-trash-line-duotone"
        size="small"
        variant="text"
        severity="secondary"
        @click="$emit('remove')"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { conditionText } from '~/lib/editor/conditionText';
import type { ConditionTerm } from '~/lib/types/v2/condition';

const $project = useProjectStore();

const $props = defineProps<{
  term: ConditionTerm;
}>();

const $emit = defineEmits<{
  (e: 'update', term: ConditionTerm): void;
  (e: 'remove'): void;
}>();
</script>

<style scoped lang="scss"></style>
