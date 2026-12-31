import { defineStore } from 'pinia';
import { append, dropLast, isNotNil, last, take } from 'ramda';

import type { AutoSaveInterval } from '~/lib/editor/autoSave';
import type { Role } from '~/lib/editor/projectRole';
import type {
  EditorProject,
  EditorProjectVersion,
} from '~/lib/shared/tables/editor_projects';

type EditorStatus = 'empty' | 'loading' | 'ready';

type EditorStackRoot = 'content' | 'media' | 'styles' | 'scores';
export type { AutoSaveInterval };

export const useEditorStore = defineStore('editor', () => {
  const status = ref<EditorStatus>('empty');
  const project = ref<EditorProject | null>(null);
  const version = ref<EditorProjectVersion | null>(null);

  /** What this tab may do with the open project; set by the session. */
  const role = ref<Role>('writer');
  /** Saving for the tab that takes over: no more edits. */
  const handingOver = ref(false);
  const readOnly = computed(() => role.value === 'reader' || handingOver.value);
  /** Changes to close every open dialog. */
  const dialogEpoch = ref(0);

  const mode = ref<'library' | 'editor'>('library');
  const root = ref<EditorStackRoot>('content');
  const stack = ref<any[]>([]);

  const showOmniBar = ref<boolean>(false);
  const showClipboard = ref<boolean>(false);

  const autoSaveInterval = ref<AutoSaveInterval>('auto');

  const toggleOmniBar = (set?: boolean) => {
    showOmniBar.value = set ?? !showOmniBar.value;
  };
  const toggleClipboard = (set?: boolean) => {
    showClipboard.value = set ?? !showClipboard.value;
  };

  function pushScreen(screen: any, idempotent?: boolean) {
    if (idempotent) {
      const topScreen = last(stack.value);
      if (isNotNil(topScreen) && topScreen.type === screen.type) {
        // replace
        stack.value = append(screen, dropLast(1, stack.value));
      } else {
        // push on the stack
        stack.value = append(screen, stack.value);
      }
    } else {
      stack.value = append(screen, stack.value);
    }
  }

  function clearStack(setRoot?: EditorStackRoot) {
    stack.value = [];
    if (setRoot) {
      root.value = setRoot;
    }
  }

  function popStack(index?: number) {
    const _stack = stack.value;
    console.log(`popStack(${index})`, _stack.length);
    if (index) {
      if (_stack.length === index + 1) {
        return;
      } else {
        stack.value = take(index + 1, _stack);
      }
    } else {
      stack.value = dropLast(1, _stack);
    }
  }

  async function withLoadingState<T>(work: () => Promise<T>): Promise<T> {
    status.value = 'loading';
    await nextTick();

    try {
      return await work();
    } finally {
      status.value = 'ready';
    }
  }

  return {
    // Data
    status,
    project,
    version,
    role,
    handingOver,
    readOnly,
    dialogEpoch,
    mode,
    root,
    stack,
    showOmniBar,
    showClipboard,
    autoSaveInterval,
    // Functions
    pushScreen,
    clearStack,
    popStack,
    withLoadingState,
    toggleOmniBar,
    toggleClipboard,
  };
});
