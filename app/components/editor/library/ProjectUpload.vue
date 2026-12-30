<template>
  <FileUpload
    ref="upload"
    mode="basic"
    :custom-upload="true"
    accept="application/json"
    :max-file-size="100 * 1024 * 1024"
    :auto="true"
    choose-icon="pi pi-file-plus"
    choose-label="Upload Project"
    @select="onFileSelect"
  />
  <ImportWarningsDialog :warnings="warnings" @close="warnings = []" />
</template>

<script setup lang="ts">
import ImportWarningsDialog from '~/components/editor/library/ImportWarningsDialog.vue';
import { useEditorLibrary } from '~/composables/editor/useEditorLibrary';
import type { ImportWarning } from '~/lib/import/warnings';
import { readFileContents } from '~/lib/shared/file';

const $toast = useToast();
const { importFile } = useEditorLibrary();
const upload = ref();
const warnings = ref<ImportWarning[]>([]);

async function onFileSelect(event: any) {
  const file = event.files[0];
  try {
    const data = await readFileContents(file);
    if (data && typeof data === 'string') {
      warnings.value = await importFile(data);
    }
  } catch (error) {
    console.error(error);
    $toast.add({
      severity: 'error',
      summary: 'Could not import the project',
      detail: error instanceof Error ? error.message : String(error),
      life: 10000,
    });
  } finally {
    // Otherwise picking the same file again does nothing.
    upload.value?.clear();
  }
}
</script>
