import { clone, equals } from 'ramda';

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

  // The stored value the draft started from.
  let base = clone(initial);

  // A writer keeps what it has not committed. A reader does too, so that a
  // takeover loses nothing, until the stored value changes.
  watch(getFromStore, (value) => {
    if (value === undefined) return;
    if ($editor.role === 'reader' && !equals(value, base)) {
      draft.value = clone(value);
    }
    base = clone(value);
  });

  return { draft, commit, cancel };
}
