<template>
  <LazyProjectLibrary v-if="editorStore.mode == 'library'" />
  <LazyProjectEditor v-if="editorStore.mode === 'editor'" />
  <DynamicDialog />
  <ConfirmDialog group="modal" />
  <ConfirmPopup group="popup" />
  <Toast />
</template>

<script setup lang="ts">
import { useEditorAutoSave } from '~/composables/editor/useEditorAutoSave';
import { useEditorLibrary } from '~/composables/editor/useEditorLibrary';
import { useEditorRouting } from '~/composables/editor/useEditorRouting';
import { useEditorStore } from '~/composables/editor/useEditorStore';

const editorStore = useEditorStore();
const { initializeFromHash } = useEditorLibrary();

// Initialize hash-based routing
useEditorRouting();

const autoSave = useEditorAutoSave();

const warnUnsaved = (event: BeforeUnloadEvent) => {
  if (autoSave.hasUnsavedChanges()) event.preventDefault();
};

// Initialize from hash on mount
onMounted(() => {
  window.addEventListener('beforeunload', warnUnsaved);
  initializeFromHash();
});
onUnmounted(() => {
  window.removeEventListener('beforeunload', warnUnsaved);
});

onBeforeRouteLeave(() => autoSave.closeProject());
</script>

<style>
body {
  background: var(--p-stone-700);
  height: 100vh;
}
</style>
