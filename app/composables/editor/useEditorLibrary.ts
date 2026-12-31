import { useEditorRouting } from '~/composables/editor/useEditorRouting';
import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { requestVersionMaintenance } from '~/composables/editor/useVersionMaintenance';
import { useDexie } from '~/composables/shared/useDexie';
import {
  addImportedProject,
  importIntoProject as importStoredFile,
  parseProjectFile,
} from '~/lib/editor/fileImport';
import {
  LibraryError,
  createProject,
  openProject,
  restoreVersion as restoreStoredVersion,
  saveVersion,
  updateDetails,
} from '~/lib/editor/library';
import { stackExists } from '~/lib/editor/screenStack';
import type { ImportResult } from '~/lib/import/project';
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
    const file = await parseProjectFile(text);
    await addImportedProject(dexie, file, { asCopy: true });
    return file.warnings;
  }

  /**
   * Call through `useProjectSession`. `false`: not opened, and told why unless
   * `isCurrent` says that nobody waits for this project any more.
   */
  async function loadProject(
    projectId: number,
    options: {
      write: boolean;
      restoreNavigation?: boolean;
      isCurrent?: () => boolean;
    },
  ): Promise<boolean> {
    const { write, restoreNavigation = true, isCurrent = () => true } = options;
    try {
      const opened = await openProject(dexie, projectId, { write });
      if (!isCurrent()) return false;
      return await editorStore.withLoadingState(async () => {
        if (!isCurrent()) return false;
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
        return true;
      });
    } catch (error) {
      if (!isCurrent()) return false;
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
   * about to. `claim`: it takes over from another tab; throws if `isCurrent`
   * no longer holds by then. Without `write`, a tab that has become the writer
   * meanwhile is left as it is, to keep its edits. `false`: nothing replaced.
   */
  async function refreshProject(options: {
    write: boolean;
    claim?: boolean;
    isCurrent: () => boolean;
  }): Promise<boolean> {
    const { write, claim, isCurrent } = options;
    const projectId = editorStore.project?.id;
    if (projectId === undefined) return false;
    const opened = await openProject(dexie, projectId, {
      write,
      claim: claim ? isCurrent : undefined,
    });

    const isWanted = () =>
      isCurrent() &&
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
    const canSave = () => editorStore.project && editorStore.role === 'writer';
    if (!canSave()) return;
    await editorStore.withLoadingState(async () => {
      // The role can be lost, or the project closed, while that waits.
      if (!canSave()) return;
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

  /** The open version of a project, if it is the one open here. */
  const openVersion = (projectId: number) =>
    editorStore.project?.id === projectId ? editorStore.version! : undefined;

  /** After a write that gave a project new content. */
  async function showContent(
    projectId: number,
    changed: Awaited<ReturnType<typeof restoreStoredVersion>>,
  ) {
    requestVersionMaintenance(projectId);
    if (editorStore.project?.id !== projectId) return;

    await editorStore.withLoadingState(async () => {
      // The open screen may not exist in the new data.
      editorStore.clearStack('content');
      // Open forms unmount first, so that none writes into the new data.
      await nextTick();
      projectStore.importData(changed.data);
      editorStore.project = changed.project;
      editorStore.version = changed.version;
    });
  }

  /** Call through `useEditorAutoSave`, which saves the open project first. */
  async function restoreVersion(projectId: number, versionId: number) {
    const restored = await restoreStoredVersion(
      dexie,
      projectId,
      versionId,
      openVersion(projectId),
    );
    await showContent(projectId, restored);
  }

  /** Call through `useEditorAutoSave`, which saves the open project first. */
  async function importIntoProject(
    projectId: number,
    file: ImportResult,
    adoptUuid: boolean,
  ) {
    const imported = await importStoredFile(dexie, projectId, file, {
      current: openVersion(projectId),
      adoptUuid,
    });
    await showContent(projectId, imported);
  }

  /** Call through `useEditorAutoSave`, which saves the open project first. */
  async function saveDetails(projectId: number, details: ProjectDetails) {
    if (editorStore.project?.id === projectId && editorStore.readOnly) {
      throw new LibraryError('This project is being edited in another tab.');
    }
    const { project, version } = await updateDetails(
      dexie,
      projectId,
      details,
      openVersion(projectId),
    );
    if (version) requestVersionMaintenance(projectId);
    if (editorStore.project?.id !== projectId) return;
    // The content is the same, so it is not loaded again.
    editorStore.project = project;
    if (version) editorStore.version = version;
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
    importIntoProject,
  };
}
