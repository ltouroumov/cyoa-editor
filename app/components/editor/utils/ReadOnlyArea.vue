<template>
  <div
    :inert="editorStore.readOnly"
    :class="{ 'opacity-60': editorStore.readOnly }"
  >
    <slot />
  </div>
</template>

<script setup lang="ts">
import { useEditorStore } from '~/composables/editor/useEditorStore';

const editorStore = useEditorStore();
</script>
