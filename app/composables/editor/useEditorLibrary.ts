import { useEditorRouting } from '~/composables/editor/useEditorRouting';
import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { requestVersionMaintenance } from '~/composables/editor/useVersionMaintenance';
import { useDexie } from '~/composables/shared/useDexie';
import {
  createProject,
  importProjectFile,
  openProject,
  restoreVersion as restoreStoredVersion,
  saveVersion,
  updateDetails,
} from '~/lib/editor/library';
import { stackExists } from '~/lib/editor/screenStack';
import type { ImportWarning } from '~/lib/import/warnings';
import type { ProjectDetails } from '~/lib/shared/tables/editor_projects';

export function useEditorLibrary() {
  const $toast = useToast();

  const dexie = useDexie();
  const editorStore = useEditorStore();
  const projectStore = useProjectStore();
  const { restoreFromHash, restoreStack } = useEditorRouting();

  async function createEmptyProject(name: string) {
    await createProject(dexie, name);
  }

  async function importFile(text: string): Promise<ImportWarning[]> {
    const { warnings } = await importProjectFile(dexie, text);
    return warnings;
  }

  /** Call through `useProjectSession`. `false`: not opened, and told why. */
  async function loadProject(
    projectId: number,
    options: { write: boolean; restoreNavigation?: boolean },
  ): Promise<boolean> {
    const { write, restoreNavigation = true } = options;
    try {
      const opened = await openProject(dexie, projectId, { write });
      await editorStore.withLoadingState(async () => {
        // First, so that data it cannot take in leaves the library as it was.
        projectStore.importData(opened.data);
        editorStore.project = opened.project;
        editorStore.version = opened.version;
        editorStore.mode = 'editor';

        // Restore navigation state from hash if enabled
        if (restoreNavigation) {
          const hashState = restoreFromHash();
          if (hashState.root) {
            editorStore.root = hashState.root as any;
          }
          restoreStack(hashState);
        }
      });
      return true;
    } catch (error) {
      console.error(error);
      $toast.add({
        severity: 'error',
        summary: 'Could not open the project',
        detail: error instanceof Error ? error.message : String(error),
        life: 6000,
      });
      return false;
    }
  }

  /**
   * Replaces what is open with what is stored. `write`: this tab writes, or is
   * about to. Without it nothing happens in a tab that writes by then, as that
   * would drop its edits. `false`: nothing replaced.
   */
  async function refreshProject({
    write,
  }: {
    write: boolean;
  }): Promise<boolean> {
    const projectId = editorStore.project?.id;
    if (projectId === undefined) return false;
    const opened = await openProject(dexie, projectId, { write });

    const isWanted = () =>
      editorStore.project?.id === projectId &&
      (write || editorStore.role === 'reader');
    if (!isWanted()) return false;
    if (!stackExists(editorStore.stack, opened.data)) {
      editorStore.clearStack('content');
      // The open screen unmounts before what it shows is gone.
      await nextTick();
      if (!isWanted()) return false;
    }
    projectStore.importData(opened.data);
    editorStore.project = opened.project;
    editorStore.version = opened.version;
    return true;
  }

  async function unloadProject() {
    await editorStore.withLoadingState(async () => {
      projectStore.clearData();
      editorStore.project = null;
      editorStore.version = null;
      editorStore.mode = 'library';
      editorStore.clearStack('content');
    });
  }

  /** Saves the open project; throws when it cannot. */
  async function saveProject({ manual }: { manual: boolean }) {
    // Not `readOnly`: the save before a handover has to run.
    if (!editorStore.project || editorStore.role === 'reader') return;
    await editorStore.withLoadingState(async () => {
      const previous = editorStore.version!;
      const saved = await saveVersion(
        dexie,
        previous,
        projectStore.exportData(),
        { forceNew: manual },
      );
      // Unless the project was reloaded or closed during the save.
      if (editorStore.version === previous) editorStore.version = saved;
      if (saved.id !== previous.id) requestVersionMaintenance(saved.projectId);
    });
  }

  /** Call through `useEditorAutoSave`, which saves the open project first. */
  async function restoreVersion(projectId: number, versionId: number) {
    const restored = await restoreStoredVersion(dexie, projectId, versionId);
    requestVersionMaintenance(projectId);
    if (editorStore.project?.id !== projectId) return;

    await editorStore.withLoadingState(async () => {
      // The open screen may not exist in the restored data.
      editorStore.clearStack('content');
      // Open forms unmount first, so that none writes into the new data.
      await nextTick();
      projectStore.importData(restored.data);
      editorStore.project = restored.project;
      editorStore.version = restored.version;
    });
  }

  async function saveDetails(projectId: number, details: ProjectDetails) {
    const project = await updateDetails(dexie, projectId, details);
    if (editorStore.project?.id === projectId) editorStore.project = project;
  }

  return {
    saveDetails,
    createEmptyProject,
    importFile,
    loadProject,
    refreshProject,
    unloadProject,
    saveProject,
    restoreVersion,
  };
}
