<template>
  <div class="flex flex-col gap-4">
    <div v-for="group in groups" :key="group.label" class="flex flex-col">
      <h3 class="font-bold text-surface-400 border-b border-surface-700 pb-1">
        {{ group.label }}
      </h3>
      <div
        v-for="version in group.versions"
        :key="version.id"
        class="flex flex-row items-center gap-4 py-1 min-h-12"
      >
        <span class="tabular-nums">{{ format(version.savedAt, 'HH:mm') }}</span>
        <span class="w-12 tabular-nums">
          {{ version.revision ? `r${version.revision}` : '' }}
        </span>
        <span class="grow text-muted-color">{{ describe(version) }}</span>
        <Tag v-if="version.isCurrent">Current</Tag>
        <Button
          v-else
          severity="secondary"
          icon="iconify solar--restart-bold"
          label="Restore"
          :disabled="isRestoring"
          @click="confirmRestore(version)"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { format } from 'date-fns';

import { useEditorAutoSave } from '~/composables/editor/useEditorAutoSave';
import { useLibraryChange } from '~/composables/editor/useLibraryChange';
import { requestVersionCounts } from '~/composables/editor/useVersionMaintenance';
import { useDexie } from '~/composables/shared/useDexie';
import { useLiveQuery } from '~/composables/shared/useLiveQuery';
import {
  type VersionEntry,
  groupByDay,
  listVersions,
} from '~/lib/editor/library';
import type { EditorProject } from '~/lib/shared/tables/editor_projects';

const dialogRef = inject<any>('dialogRef');
const { restoreVersion } = useEditorAutoSave();
const dexie = useDexie();
const $confirm = useConfirm();
const $toast = useToast();
const { changeProject } = useLibraryChange();

const { project } = dialogRef.value.data as { project: EditorProject };
const isRestoring = ref(false);

const showError = (summary: string, error: unknown) => {
  console.error(error);
  $toast.add({
    severity: 'error',
    summary,
    detail: error instanceof Error ? error.message : String(error),
    life: 10000,
  });
};

const versions = useLiveQuery<VersionEntry[]>(async () => {
  try {
    return await listVersions(dexie, project.id);
  } catch (error) {
    showError('Could not read the version history', error);
    return [];
  }
});
const groups = computed(() => groupByDay(versions.value ?? [], new Date()));

onMounted(() => requestVersionCounts(project.id));

const plural = (count: number, noun: string) =>
  `${count} ${noun}${count === 1 ? '' : 's'}`;
const describe = ({ counts }: VersionEntry) =>
  counts
    ? `${plural(counts.pages, 'page')} · ${plural(counts.choices, 'choice')}`
    : '';

// What is open is about to be replaced, so an edit made now would be lost.
const lockEditor = (locked: boolean) => {
  isRestoring.value = locked;
  Object.assign(dialogRef.value.options.props, {
    closable: !locked,
    closeOnEscape: !locked,
  });
  // The dialogs are outside the app root. Without its close button this one
  // has nothing to hold the focus, and Tab would reach the editor.
  document.getElementById('__nuxt')!.inert = locked;
};

const doRestore = async (versionId: number) => {
  lockEditor(true);
  try {
    let isRestored = false;
    await changeProject(project.id, async () => {
      isRestored = await restoreVersion(project.id, versionId);
    });
    // A refusal or a failed save has its own message.
    if (isRestored) {
      $toast.add({
        severity: 'success',
        summary: 'Version restored',
        life: 3000,
      });
      dialogRef.value.close();
    }
  } catch (error) {
    showError('Could not restore the version', error);
  } finally {
    lockEditor(false);
  }
};

const confirmRestore = (version: VersionEntry) => {
  const savedAt = format(version.savedAt, 'yyyy-MM-dd HH:mm');
  $confirm.require({
    group: 'modal',
    icon: 'pi pi-history',
    header: 'Restore version',
    message: `Restore the version of ${savedAt}? Your current version stays in the history.`,
    rejectProps: {
      label: 'Cancel',
      severity: 'secondary',
      outlined: true,
    },
    acceptProps: {
      label: 'Restore',
    },
    accept: () => doRestore(version.id),
  });
};
</script>
