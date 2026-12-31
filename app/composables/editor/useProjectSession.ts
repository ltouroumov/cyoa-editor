import { defineStore } from 'pinia';

import { pendingEdits } from '~/composables/editor/draft/useDraft';
import { useEditorAutoSave } from '~/composables/editor/useEditorAutoSave';
import { useEditorLibrary } from '~/composables/editor/useEditorLibrary';
import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useDexie } from '~/composables/shared/useDexie';
import {
  type ProjectSession,
  type RoleHost,
  type RoleReason,
  type TakeOverResult,
  joinProject,
} from '~/lib/editor/projectRole';
import { parseHash } from '~/lib/editor/routing';
import { watchProject } from '~/lib/editor/watchProject';

/** One opening of a project, until it is closed. */
type Opened = {
  projectId: number;
  session?: ProjectSession;
  /** Whether the project could be loaded. */
  loaded: PromiseWithResolvers<boolean>;
  isLoaded: boolean;
  /** The last refresh. They run one after another, once loaded. */
  refreshed: Promise<unknown>;
  stopFollowing?: () => void;
};

/** The open project: whether this tab edits it or follows another that does. */
export const useProjectSession = defineStore('editor/session', () => {
  const $editor = useEditorStore();
  const $library = useEditorLibrary();
  const $autoSave = useEditorAutoSave();
  const $confirm = useConfirm();
  const $toast = useToast();
  const dexie = useDexie();

  /** Writer only: how many other tabs have the project open. */
  const readers = ref(0);
  /** Whether this tab is waiting for the answer to a takeover. */
  const asking = ref(false);

  let current: Opened | undefined;

  const notify = (severity: 'info' | 'warn', summary: string) => {
    // A warning tells of lost work: it stays until it is dismissed.
    const life = severity === 'info' ? 10000 : undefined;
    const message = { severity, summary, life };
    $toast.add(message);
    return message;
  };
  let handedOverNotice: ReturnType<typeof notify> | undefined;

  function closeDialogs() {
    $editor.dialogEpoch++;
    $confirm.close();
    $editor.toggleOmniBar(false);
  }

  /**
   * `write`: this tab writes, or is about to. `claim`: it takes over, for as
   * long as this returns true.
   */
  function refresh(
    mine: Opened,
    { write, claim }: { write: boolean; claim?: () => boolean },
  ): Promise<void> {
    const isCurrent = () => current === mine && (!claim || claim());
    const done = mine.refreshed.then(async () => {
      if (!isCurrent()) return;
      const isReplaced = await $library.refreshProject({
        write,
        claim: !!claim,
        isCurrent,
      });
      if (!isReplaced) return;
      $autoSave.discard();
      // Forms take in the new data before anything can be edited.
      await nextTick();
    });
    mine.refreshed = done.catch(() => {});
    return done;
  }

  function refreshReader(mine: Opened) {
    refresh(mine, { write: false }).catch((error: unknown) =>
      console.error('Could not reload the project', error),
    );
  }

  /** Keeps a reader up to date. */
  function follow(mine: Opened) {
    if (!mine.isLoaded || mine.stopFollowing) return;
    mine.stopFollowing = watchProject(dexie, mine.projectId, (project) => {
      if (current !== mine || $editor.role !== 'reader') return;
      if (project) return refreshReader(mine);
      stopFollowing(mine);
      closeDialogs();
      notify('warn', 'This project was deleted.');
      void $library.unloadProject();
    });
  }

  function stopFollowing(mine: Opened) {
    mine.stopFollowing?.();
    mine.stopFollowing = undefined;
  }

  function announce(mine: Opened, reason: RoleReason) {
    // The tab that asked can go away before it takes the role.
    if (reason === 'resumed' && handedOverNotice) {
      $toast.remove(handedOverNotice);
    }
    handedOverNotice = undefined;

    switch (reason) {
      case 'inherited':
        notify('info', 'The other tab stopped editing. You are now editing.');
        break;
      case 'handed-over':
        handedOverNotice = notify(
          'info',
          'Another tab took over editing. Your changes were saved.',
        );
        break;
      case 'forced-out':
        closeDialogs();
        notify(
          'warn',
          'Another tab took over editing. Unsaved changes here were lost.',
        );
        refreshReader(mine);
        break;
      case 'stepped-down':
        closeDialogs();
        break;
    }
  }

  const createHost = (mine: Opened): RoleHost => ({
    async prepareToWrite(isCurrent) {
      // Stores the first version if there is none, so that saves have one.
      await refresh(mine, { write: true, claim: isCurrent });
    },
    async handOver() {
      if (!(await mine.loaded.promise) || current !== mine) return false;
      pendingEdits.flush();
      $editor.handingOver = true;
      const isSaved = await $autoSave.flush();
      // Closed, or no longer the writer, since then.
      if (current !== mine || !$editor.handingOver) return false;
      if (isSaved) closeDialogs();
      else $editor.handingOver = false;
      return isSaved;
    },
    onRole(role, reason) {
      if (current !== mine) return;
      $editor.role = role;
      $editor.handingOver = false;
      if (role === 'reader') {
        readers.value = 0;
        follow(mine);
      } else {
        stopFollowing(mine);
      }
      announce(mine, reason);
    },
    onReaders(count) {
      if (current === mine) readers.value = count;
    },
  });

  async function open(projectId: number): Promise<void> {
    if (current) return;
    const loaded: PromiseWithResolvers<boolean> = Promise.withResolvers();
    const mine: Opened = {
      projectId,
      loaded,
      isLoaded: false,
      refreshed: loaded.promise,
    };
    current = mine;

    try {
      mine.session = await joinProject(projectId, createHost(mine));
    } catch (error) {
      console.error(error);
      $toast.add({
        severity: 'error',
        summary: 'Could not open the project',
        detail: error instanceof Error ? error.message : String(error),
        life: 6000,
      });
      if (current === mine) close();
      return loaded.resolve(false);
    }
    if (current !== mine) {
      mine.session.leave();
      return loaded.resolve(false);
    }

    const write = $editor.role === 'writer';
    const isLoaded = await $library.loadProject(projectId, {
      write,
      isCurrent: () => current === mine,
    });
    if (current !== mine) {
      // The editor was left meanwhile: nothing may stay open without a role.
      if (isLoaded && !current) await $library.unloadProject();
      return loaded.resolve(false);
    }
    if (!isLoaded) close();
    mine.isLoaded = isLoaded;
    loaded.resolve(isLoaded);
    if (isLoaded && $editor.role === 'reader') follow(mine);
  }

  async function openFromHash(): Promise<void> {
    const { projectId } = parseHash(window.location.hash);
    if (projectId) await open(projectId);
  }

  /** `force`: after `no-answer`, without waiting for the other tab. */
  async function takeOver(force = false): Promise<TakeOverResult> {
    const mine = current;
    if (!mine?.session) return 'failed';
    asking.value = true;
    try {
      return await mine.session.takeOver({ force });
    } finally {
      if (current === mine) asking.value = false;
    }
  }

  /** Gives the role up. Does not save, nor close the project. */
  function close(): void {
    const mine = current;
    if (!mine) return;
    current = undefined;
    stopFollowing(mine);
    mine.session?.leave();
    handedOverNotice = undefined;
    readers.value = 0;
    asking.value = false;
    $editor.role = 'writer';
    $editor.handingOver = false;
  }

  $autoSave.onStale(async () => {
    const mine = current;
    if (!mine) return;
    mine.session?.stepDown();
    // Without Web Locks the tab stays the writer.
    await refresh(mine, { write: $editor.role === 'writer' });
  });

  // Sync, so that the next project never opens within this session.
  watch(
    () => $editor.project,
    (project) => {
      if (!project) close();
    },
    { flush: 'sync' },
  );

  return { readers, asking, open, openFromHash, takeOver, close };
});
