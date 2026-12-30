import { clone } from 'ramda';

import { useProjectStore } from '~/composables/editor/useProjectStore';
import { createPendingEdits } from '~/lib/editor/pendingEdits';
import { type DebouncedFn, debounce } from '~/lib/shared/debounce';

export const DRAFT_FLUSH_DELAY = 300;

/** Drafts that have not reached the store yet; flushed before a save. */
export const pendingEdits = createPendingEdits();

export function useDraft<T>(
  getFromStore: () => T | undefined,
  setToStore: (value: T) => void,
): Ref<T> {
  const $project = useProjectStore();

  const initial = getFromStore();
  if (initial === undefined) {
    throw new Error(
      '[useDraft] getFromStore() returned undefined on init — entity does not exist in the store',
    );
  }
  const draft = ref<T>(clone(initial)) as Ref<T>;
  let isWriting = false;
  let isUpdating = false;

  const doFlush = (value: T): void => {
    isWriting = true;
    setToStore(value);
    $project.markDirty();
    nextTick(() => {
      isWriting = false;
    });
  };

  const debouncedFlush: DebouncedFn<[T]> = debounce(doFlush, DRAFT_FLUSH_DELAY);

  watch(
    draft,
    (value) => {
      if (isUpdating) return;
      debouncedFlush(value);
    },
    { deep: true },
  );

  watch(getFromStore, (newVal) => {
    if (isWriting) return;
    debouncedFlush.cancel();
    if (newVal !== undefined) {
      isUpdating = true;
      draft.value = clone(newVal);
      nextTick(() => {
        isUpdating = false;
      });
    }
  });

  const removePending = pendingEdits.add(debouncedFlush.flush);

  onUnmounted(() => {
    debouncedFlush.flush();
    removePending();
  });

  return draft;
}
