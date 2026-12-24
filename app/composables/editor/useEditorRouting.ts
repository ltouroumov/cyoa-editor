import { watchDebounced } from '@vueuse/core';
import { isEmpty, last } from 'ramda';

import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import {
  type HashState,
  buildHash,
  deserializeScreen,
  parseHash,
  serializeScreen,
} from '~/lib/editor/routing';
import { buildStackFromObjectId } from '~/lib/editor/screenStack';

export function useEditorRouting() {
  const editorStore = useEditorStore();

  // Sync state to URL hash
  function syncToHash() {
    if (editorStore.mode !== 'editor' || !editorStore.project) {
      // Clear hash when not in editor mode or no project
      if (window.location.hash) {
        window.location.hash = '';
      }
      return;
    }

    const state: HashState = {
      projectId: editorStore.project.id,
      root: editorStore.root,
    };

    // Serialize only the last screen in stack
    if (!isEmpty(editorStore.stack)) {
      const lastScreen = last(editorStore.stack);
      state.screen = serializeScreen(lastScreen);
    }

    const hash = buildHash(state);
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    }
  }

  // Restore state from URL hash
  function restoreFromHash(): HashState {
    return parseHash(window.location.hash);
  }

  // Restore navigation stack from hash
  function restoreStack(hashState: HashState) {
    if (!hashState.screen) {
      editorStore.stack = [];
      return;
    }

    const screen = deserializeScreen(hashState.screen);
    if (!screen) {
      editorStore.stack = [];
      return;
    }

    // Rebuild full stack from object ID
    const stack = buildStackFromObjectId(
      useProjectStore(),
      screen.objectId,
      screen.type,
    );
    editorStore.stack = stack;
  }

  // Watch for changes and sync to hash (debounced to avoid excessive updates)
  watchDebounced(
    [
      () => editorStore.mode,
      () => editorStore.project?.id,
      () => editorStore.root,
      () => editorStore.stack,
    ],
    syncToHash,
    { debounce: 300, maxWait: 1000 },
  );

  return {
    restoreFromHash,
    restoreStack,
  };
}
