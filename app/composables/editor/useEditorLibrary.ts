import { useEditorRouting } from '~/composables/editor/useEditorRouting';
import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { useDexie } from '~/composables/shared/useDexie';
import {
  LibraryError,
  createProject,
  importProjectFile,
  openProject,
  saveVersion,
} from '~/lib/editor/library';
import { ImportError } from '~/lib/import/ImportError';
import type { ImportWarning } from '~/lib/import/warnings';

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

  async function loadProject(projectId: number, restoreNavigation = true) {
    let opened: Awaited<ReturnType<typeof openProject>>;
    try {
      opened = await openProject(dexie, projectId);
    } catch (error) {
      if (!(error instanceof ImportError || error instanceof LibraryError)) {
        throw error;
      }
      $toast.add({
        severity: 'error',
        summary: 'Could not open the project',
        detail: error.message,
        life: 6000,
      });
      return;
    }

    await editorStore.withLoadingState(async () => {
      editorStore.project = opened.project;
      editorStore.version = opened.version;
      projectStore.importData(opened.data);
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
  }

  async function initializeFromHash() {
    const { projectId } = restoreFromHash();
    if (projectId) await loadProject(projectId);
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
    await editorStore.withLoadingState(async () => {
      editorStore.version = await saveVersion(
        dexie,
        editorStore.version!,
        projectStore.exportData(),
        { forceNew: manual },
      );
    });
  }

  return {
    createEmptyProject,
    importFile,
    loadProject,
    unloadProject,
    saveProject,
    initializeFromHash,
  };
}
