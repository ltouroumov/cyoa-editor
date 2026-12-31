import { defineStore } from 'pinia';
import type { MenuItem } from 'primevue/menuitem';

import { pendingEdits } from '~/composables/editor/draft/useDraft';
import { useEditorLibrary } from '~/composables/editor/useEditorLibrary';
import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import {
  type AutoSaveInterval,
  createSaveScheduler,
} from '~/lib/editor/autoSave';

export const useEditorAutoSave = defineStore('editor/auto-save', () => {
  const $editor = useEditorStore();
  const $project = useProjectStore();
  const $library = useEditorLibrary();
  const $toast = useToast();

  const whenInterval = (name: AutoSaveInterval) => {
    if ($editor.autoSaveInterval === name)
      return 'iconify solar--check-circle-line-duotone';
    else return undefined;
  };

  const writeSaveInterval = (name: AutoSaveInterval) => () => {
    $editor.autoSaveInterval = name;
  };

  const menuOptions = computed((): MenuItem[] => {
    return [
      {
        label: 'Disabled',
        icon: whenInterval('off'),
        command: writeSaveInterval('off'),
      },
      { separator: true },
      {
        label: 'Auto',
        icon: whenInterval('auto'),
        command: writeSaveInterval('auto'),
      },
      {
        label: '30 Seconds',
        icon: whenInterval(30 * 1000),
        command: writeSaveInterval(30 * 1000),
      },
      {
        label: '1 Minute',
        icon: whenInterval(60 * 1000),
        command: writeSaveInterval(60 * 1000),
      },
      {
        label: '2 Minutes',
        icon: whenInterval(120 * 1000),
        command: writeSaveInterval(120 * 1000),
      },
      {
        label: '5 Minutes',
        icon: whenInterval(300 * 1000),
        command: writeSaveInterval(300 * 1000),
      },
      {
        label: '10 Minutes',
        icon: whenInterval(600 * 1000),
        command: writeSaveInterval(600 * 1000),
      },
    ];
  });

  const isDirty = ref(false);
  const isSaving = ref(false);
  const hasFailed = ref(false);

  const scheduler = createSaveScheduler({
    changeVersion: () => $project.changeVersion,
    beforeSave: () => pendingEdits.flush(),
    save: (request) => $library.saveProject(request),
    onError: (error) => {
      console.error(error);
      $toast.add({
        severity: 'error',
        summary: 'Could not save the project',
        detail: error instanceof Error ? error.message : String(error),
        life: 10000,
      });
    },
    onState: (state) => {
      isDirty.value = state.isDirty;
      isSaving.value = state.isSaving;
      hasFailed.value = state.hasFailed;
    },
  });

  watch(
    () => $project.changeVersion,
    () => scheduler.changed(),
  );
  watch(
    () => $editor.autoSaveInterval,
    (interval) => scheduler.setInterval(interval),
    { immediate: true },
  );
  // Sync, so that no edit of the next project is counted as saved.
  watch(
    () => $editor.project?.id,
    () => scheduler.reset(),
    { flush: 'sync' },
  );

  async function saveNow(): Promise<boolean> {
    const saved = await scheduler.save();
    if (saved) {
      $toast.add({
        severity: 'success',
        summary: 'Project saved',
        detail: 'Your project has been saved successfully.',
        life: 3000,
      });
    }
    return saved;
  }

  async function saveAndUnload(): Promise<boolean> {
    if ($editor.project === null) return true;

    if (!(await scheduler.flush())) return false;
    await $library.unloadProject();
    return true;
  }

  let closing: Promise<boolean> | undefined;
  /** Saves, then closes. `false` leaves the project open. */
  function closeProject(): Promise<boolean> {
    closing ??= saveAndUnload().finally(() => {
      closing = undefined;
    });
    return closing;
  }

  /** `false` means the open project could not be saved, and is unchanged. */
  async function restoreVersion(
    projectId: number,
    versionId: number,
  ): Promise<boolean> {
    const restore = () => $library.restoreVersion(projectId, versionId);
    if ($editor.project?.id !== projectId) {
      await restore();
      return true;
    }
    return scheduler.replace(restore);
  }

  function hasUnsavedChanges(): boolean {
    pendingEdits.flush();
    return $editor.project !== null && scheduler.isDirty();
  }

  return {
    isDirty,
    isSaving,
    hasFailed,
    menuOptions,
    saveNow,
    closeProject,
    restoreVersion,
    hasUnsavedChanges,
  };
});
