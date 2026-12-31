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
  <Dialog
    :visible="known !== undefined"
    modal
    header="Already in your library"
    :style="{ width: '32rem', maxWidth: '95vw' }"
    @update:visible="known = undefined"
  >
    <template v-if="known">
      <p>
        This file belongs to <strong>{{ known.project.name }}</strong><template
          v-if="known.project.deleted"
          >, which is deleted</template
        >.
      </p>
      <p v-if="known.isHeld" class="text-muted-color">
        It is being edited in another tab, so it cannot be updated now.
      </p>
      <div class="flex flex-row justify-end gap-2 pt-3">
        <Button severity="secondary" outlined @click="addCopy">
          Add a separate copy
        </Button>
        <Button v-if="!known.isHeld" @click="update">
          {{ known.project.deleted ? 'Restore and update' : 'Update' }}
        </Button>
      </div>
    </template>
  </Dialog>
  <ImportWarningsDialog :warnings="warnings" @close="warnings = []" />
</template>

<script setup lang="ts">
import ImportWarningsDialog from '~/components/editor/library/ImportWarningsDialog.vue';
import { useEditorLibrary } from '~/composables/editor/useEditorLibrary';
import { useImportDialog } from '~/composables/editor/useImportDialog';
import { useDexie } from '~/composables/shared/useDexie';
import { findByUuid, parseProjectFile } from '~/lib/editor/fileImport';
import { heldProjects } from '~/lib/editor/projectRole';
import type { ImportResult } from '~/lib/import/project';
import type { ImportWarning } from '~/lib/import/warnings';
import { readFileContents } from '~/lib/shared/file';
import type { EditorProject } from '~/lib/shared/tables/editor_projects';

const $toast = useToast();
const dexie = useDexie();
const { addFile } = useEditorLibrary();
const { openImport } = useImportDialog();
const upload = ref();
const warnings = ref<ImportWarning[]>([]);
/** A file of a project that is in the library, awaiting an answer. */
const known = shallowRef<{
  file: ImportResult;
  project: EditorProject;
  isHeld: boolean;
}>();

async function attempt(action: () => Promise<void>) {
  try {
    await action();
  } catch (error) {
    console.error(error);
    $toast.add({
      severity: 'error',
      summary: 'Could not import the project',
      detail: error instanceof Error ? error.message : String(error),
      life: 10000,
    });
  }
}

const add = (file: ImportResult, asCopy: boolean) =>
  attempt(async () => {
    await addFile(file, asCopy);
    warnings.value = file.warnings;
  });

const addCopy = () => {
  const { file } = known.value!;
  known.value = undefined;
  void add(file, true);
};

const update = () => {
  const { project, file } = known.value!;
  known.value = undefined;
  openImport(project, file);
};

async function onFileSelect(event: any) {
  await attempt(async () => {
    const file = await parseProjectFile(await readFileContents(event.files[0]));
    const project = await findByUuid(dexie, file.stamp.uuid);
    if (!project) return add(file, false);
    const isHeld = (await heldProjects()).has(project.id);
    known.value = { file, project, isHeld };
  });
  // Otherwise picking the same file again does nothing.
  upload.value?.clear();
}
</script>
