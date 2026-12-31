import { clone } from 'ramda';

import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectStore } from '~/composables/editor/useProjectStore';

export const DRAFT_FLUSH_DELAY = 300;

export function useSaveDraft<T>(
  getFromStore: () => T | undefined,
  setToStore: (value: T) => void,
): { draft: Ref<T>; commit(): void; cancel(): void } {
  const $editor = useEditorStore();
  const $project = useProjectStore();

  const initial = getFromStore();
  if (initial === undefined) {
    throw new Error(
      '[useDraft] getFromStore() returned undefined on init — entity does not exist in the store',
    );
  }

  const draft = ref<T>(clone(initial)) as Ref<T>;

  const commit = () => {
    if ($editor.readOnly) return;
    setToStore(draft.value);
    $project.markDirty();
    draft.value = clone(getFromStore()!);
  };

  const cancel = () => {
    draft.value = clone(getFromStore()!);
  };

  // A reader follows the project; a writer keeps what it has not committed.
  watch(getFromStore, (value) => {
    if ($editor.role === 'reader' && value !== undefined) {
      draft.value = clone(value);
    }
  });

  return { draft, commit, cancel };
}
