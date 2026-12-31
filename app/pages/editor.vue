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
import { startDeletedSweep } from '~/composables/editor/useVersionMaintenance';

const editorStore = useEditorStore();
const { initializeFromHash } = useEditorLibrary();

// Initialize hash-based routing
useEditorRouting();

const autoSave = useEditorAutoSave();

const warnUnsaved = (event: BeforeUnloadEvent) => {
  if (autoSave.hasUnsavedChanges()) event.preventDefault();
};

let stopSweep: (() => void) | undefined;

// Initialize from hash on mount
onMounted(() => {
  stopSweep = startDeletedSweep();
  window.addEventListener('beforeunload', warnUnsaved);
  initializeFromHash();
});
onUnmounted(() => {
  stopSweep?.();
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
