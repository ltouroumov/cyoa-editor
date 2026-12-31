<template>
  <LazyProjectLibrary v-if="editorStore.mode == 'library'" />
  <LazyProjectEditor v-if="editorStore.mode === 'editor'" />
  <DynamicDialog :key="editorStore.dialogEpoch" />
  <ConfirmDialog group="modal" />
  <ConfirmPopup group="popup" />
  <Toast />
</template>

<script setup lang="ts">
import { useEditorAutoSave } from '~/composables/editor/useEditorAutoSave';
import { useEditorRouting } from '~/composables/editor/useEditorRouting';
import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectSession } from '~/composables/editor/useProjectSession';
import { startDeletedSweep } from '~/composables/editor/useVersionMaintenance';

const editorStore = useEditorStore();
const session = useProjectSession();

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
  session.openFromHash();
});
onUnmounted(() => {
  stopSweep?.();
  session.close();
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
