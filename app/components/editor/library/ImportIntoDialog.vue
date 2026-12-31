<template>
  <div class="flex flex-col items-stretch gap-3">
    <p v-if="project.deleted" class="text-muted-color">
      This project is deleted. Importing restores it.
    </p>

    <template v-if="!check">
      <p>Choose a project file to add as a new revision.</p>
      <FileUpload
        ref="upload"
        mode="basic"
        :custom-upload="true"
        accept="application/json"
        :max-file-size="100 * 1024 * 1024"
        :auto="true"
        :disabled="isBusy"
        choose-icon="pi pi-file-plus"
        choose-label="Choose File"
        @select="onFileSelect"
      />
    </template>

    <template v-else>
      <Message v-if="check.uuid === 'mismatch'" severity="warn">
        This file belongs to another project: it is
        <strong>{{ check.file.name ?? 'unnamed' }}</strong>, and this one is
        <strong>{{ check.current.name }}</strong>. Importing it gives this
        project the file's ID.
      </Message>
      <Message v-else-if="check.uuid === 'missing'" severity="warn">
        This file has no project ID, so it cannot be checked that it belongs
        here.
      </Message>
      <Message v-if="check.needsConfirm" severity="warn">
        This file may be older than your project.
      </Message>
      <dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        <dt class="text-muted-color">Your project</dt>
        <dd class="tabular-nums">
          {{ describe(check.current.revision, check.current.savedAt) }}
        </dd>
        <dt class="text-muted-color">The file</dt>
        <dd class="tabular-nums">
          {{ describe(check.file.revision, check.file.savedAt) }}
        </dd>
      </dl>
      <p class="text-sm text-muted-color">
        It will be added as revision {{ check.nextRevision }}. Your current
        revision stays in the history.
        <template v-if="!hasHeader">
          Your title, author and other details are kept.
        </template>
      </p>
    </template>

    <div class="flex flex-row justify-end gap-2">
      <Button
        severity="secondary"
        outlined
        :disabled="isLocked"
        @click="dialogRef.close()"
      >
        Cancel
      </Button>
      <Button v-if="check" :disabled="isBusy" @click="doImport">
        Import anyway
      </Button>
    </div>
  </div>
  <ImportWarningsDialog :warnings="warnings" @close="dialogRef.close()" />
</template>

<script setup lang="ts">
import { format } from 'date-fns';

import ImportWarningsDialog from '~/components/editor/library/ImportWarningsDialog.vue';
import { useDialogLock } from '~/composables/editor/useDialogLock';
import { useEditorAutoSave } from '~/composables/editor/useEditorAutoSave';
import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useLibraryChange } from '~/composables/editor/useLibraryChange';
import { useDexie } from '~/composables/shared/useDexie';
import {
  type ImportCheck,
  checkImport,
  parseProjectFile,
} from '~/lib/editor/fileImport';
import { prepareImport } from '~/lib/editor/importFlow';
import { restoreProject } from '~/lib/editor/library';
import type { ImportResult } from '~/lib/import/project';
import type { ImportWarning } from '~/lib/import/warnings';
import { readFileContents } from '~/lib/shared/file';
import type { EditorProject } from '~/lib/shared/tables/editor_projects';

const dialogRef = inject<any>('dialogRef');
const dexie = useDexie();
const editorStore = useEditorStore();
const $autoSave = useEditorAutoSave();
const $toast = useToast();
const { changeProject } = useLibraryChange();
const { isLocked, lock } = useDialogLock(dialogRef);

const { project, file: given } = dialogRef.value.data as {
  project: EditorProject;
  file?: ImportResult;
};

// Shallow: the file's data is large, and is only read.
const file = shallowRef<ImportResult>();
const check = ref<ImportCheck>();
const warnings = ref<ImportWarning[]>([]);
const isReading = ref(false);
const upload = ref();

let isClosed = false;
onUnmounted(() => {
  isClosed = true;
});

const isBusy = computed(() => isReading.value || isLocked.value);
const hasHeader = computed(() => file.value?.hasHeader ?? false);

const describe = (revision?: number, savedAt?: Date) =>
  [
    revision ? `r${revision}` : 'no revision number',
    savedAt ? format(savedAt, 'yyyy-MM-dd HH:mm') : 'unknown time',
  ].join(' · ');

const showError = (error: unknown) => {
  console.error(error);
  $toast.add({
    severity: 'error',
    summary: 'Could not import the project',
    detail: error instanceof Error ? error.message : String(error),
    life: 10000,
  });
};

const doImport = async () => {
  const source = file.value;
  if (!source || !check.value || isLocked.value) return;
  const adoptUuid = check.value.uuid === 'mismatch';
  lock(true);
  try {
    let isImported = false;
    await changeProject(project.id, async () => {
      if (project.deleted) await restoreProject(dexie, project.id);
      isImported = await $autoSave.importFile(project.id, source, adoptUuid);
    });
    // A refusal or a failed save has its own message.
    if (!isImported) return;
    $toast.add({ severity: 'success', summary: 'File imported', life: 3000 });
    if (source.warnings.length) warnings.value = source.warnings;
    else dialogRef.value.close();
  } catch (error) {
    showError(error);
  } finally {
    lock(false);
  }
};

/** Imports at once when nothing needs the author's say. */
const compare = async (source: ImportResult) => {
  const result = await prepareImport({
    // Saved first, so that the numbers shown are those the file is added to.
    save: async () =>
      editorStore.project?.id !== project.id || (await $autoSave.flush()),
    check: () => checkImport(dexie, project.id, source),
    isAbandoned: () => isClosed,
  });
  if (!result) return;
  file.value = source;
  check.value = result;
  if (result.uuid === 'same' && !result.needsConfirm) await doImport();
};

const read = async (load: () => Promise<ImportResult>) => {
  // Held until the comparison ends, so that no second file is picked.
  isReading.value = true;
  try {
    await compare(await load());
  } catch (error) {
    showError(error);
  } finally {
    isReading.value = false;
    // Otherwise picking the same file again does nothing.
    upload.value?.clear();
  }
};

const onFileSelect = (event: any) =>
  read(async () => {
    const text = await readFileContents(event.files[0]);
    return parseProjectFile(text);
  });

onMounted(() => {
  if (given) void read(async () => given);
});
</script>
