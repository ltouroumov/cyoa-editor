<template>
  <div class="col-span-2 border border-surface-700 rounded p-2">
    <EditCondition
      title="Visible When"
      :condition="condition"
      :compact="true"
      @update="$emit('update', $event)"
    />
  </div>
</template>

<script setup lang="ts">
import type { ConditionTerm } from '~/lib/types/v2/condition';

defineProps<{
  condition: ConditionTerm;
}>();

defineEmits<{
  (e: 'update', condition: ConditionTerm | undefined): void;
}>();
</script>
