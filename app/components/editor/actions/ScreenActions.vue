<template>
  <ReadOnlyArea class="pe-4">
    <div v-for="(action, index) in actions" :key="index">
      <Button
        :label="action.label"
        :icon="action.icon"
        :severity="action.severity"
        size="small"
        @click="action?.command?.call(action)"
      />
    </div>
  </ReadOnlyArea>
</template>

<script setup lang="ts">
import ReadOnlyArea from '~/components/editor/utils/ReadOnlyArea.vue';
import { useActionsDispatch } from '~/composables/editor/useActionsDispatch';

const { actions } = useActionsDispatch();
</script>

<style scoped lang="scss"></style>
