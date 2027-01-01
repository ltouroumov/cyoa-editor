<template>
  <div ref="box" class="col-span-2 border border-surface-700 rounded p-2">
    <EditCondition
      title="Visible When"
      :condition="condition"
      :compact="true"
      @update="onUpdate($event)"
    />
  </div>
</template>

<script setup lang="ts">
import type { ConditionTerm } from '~/lib/types/v2/condition';

defineProps<{
  condition: ConditionTerm;
}>();

const $emit = defineEmits<{
  (e: 'update', condition: ConditionTerm | undefined): void;
}>();

const $confirm = useConfirm();
const box = ref<HTMLElement>();

// Removing the condition removes the component, which cannot be added back.
function onUpdate(condition: ConditionTerm | undefined) {
  if (condition !== undefined) {
    $emit('update', condition);
    return;
  }
  $confirm.require({
    group: 'popup',
    target: box.value,
    icon: 'pi pi-exclamation-triangle',
    header: 'Remove Visibility Condition',
    message: 'Remove this condition? It cannot be added back here.',
    rejectProps: {
      label: 'Cancel',
      severity: 'secondary',
      outlined: true,
    },
    acceptProps: {
      label: 'Delete',
    },
    accept: () => $emit('update', undefined),
  });
}
</script>
