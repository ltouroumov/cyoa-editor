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
import { StaleSaveError } from '~/lib/editor/library';
import type { ImportResult } from '~/lib/import/project';
import type { ProjectDetails } from '~/lib/shared/tables/editor_projects';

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

  let handleStale = async () => {};
  /** Sets what brings the stored project back after a refused save. */
  function onStale(handler: () => Promise<void>) {
    handleStale = handler;
  }

  // Counted, as the scheduler sees a refused save as a finished one.
  let refusals = 0;

  /** Runs a write; when it is refused, brings the stored project back. */
  async function unlessStale(write: () => Promise<void>) {
    try {
      await write();
    } catch (error) {
      if (!(error instanceof StaleSaveError)) throw error;
      refusals++;
      // A tab that was forced out during the save has been told already.
      if ($editor.role === 'writer') {
        // Without `life`, so that it stays until it is dismissed.
        $toast.add({
          severity: 'warn',
          summary:
            'This project changed somewhere else. Unsaved changes here were discarded.',
        });
      }
      await handleStale();
    }
  }

  /** Runs a save; `false` too when it was refused and the edits discarded. */
  async function isSaved(run: () => Promise<boolean>): Promise<boolean> {
    const before = refusals;
    return (await run()) && refusals === before;
  }

  const scheduler = createSaveScheduler({
    changeVersion: () => $project.changeVersion,
    beforeSave: () => pendingEdits.flush(),
    save: (request) => unlessStale(() => $library.saveProject(request)),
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
    if ($editor.readOnly) return false;
    const saved = await isSaved(scheduler.save);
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

  /**
   * Runs a write that adds to a stored project. For the open one, unsaved work
   * is saved first and no save runs alongside. `false`: `work` was not done,
   * because that save failed or this tab may not write.
   */
  async function changeStored(
    projectId: number,
    work: () => Promise<void>,
    options?: { keepsContent: boolean },
  ): Promise<boolean> {
    if ($editor.project?.id !== projectId) {
      await work();
      return true;
    }
    let isDone = false;
    const isReplaced = await scheduler.replace(async () => {
      // The save before it can have cost this tab its role.
      if ($editor.readOnly) return;
      await unlessStale(async () => {
        await work();
        isDone = true;
      });
    }, options);
    return isReplaced && isDone;
  }

  const restoreVersion = (projectId: number, versionId: number) =>
    changeStored(projectId, () =>
      $library.restoreVersion(projectId, versionId),
    );

  const saveDetails = (projectId: number, details: ProjectDetails) =>
    changeStored(projectId, () => $library.saveDetails(projectId, details), {
      keepsContent: true,
    });

  const importFile = (
    projectId: number,
    file: ImportResult,
    adoptUuid: boolean,
  ) =>
    changeStored(projectId, () =>
      $library.importIntoProject(projectId, file, adoptUuid),
    );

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
    flush: () => isSaved(scheduler.flush),
    discard: scheduler.reset,
    onStale,
    closeProject,
    changeStored,
    restoreVersion,
    saveDetails,
    importFile,
    hasUnsavedChanges,
  };
});
