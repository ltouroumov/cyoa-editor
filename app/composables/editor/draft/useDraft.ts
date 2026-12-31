import { clone } from 'ramda';

import { useEditorStore } from '~/composables/editor/useEditorStore';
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
  const $editor = useEditorStore();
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
  // An edit came while read-only. It counts if the tab may still write after.
  let isHeld = false;

  const doFlush = (value: T): void => {
    if ($editor.readOnly) isHeld = true;
    else write(value);
  };

  const write = (value: T): void => {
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
    isHeld = false;
    if (newVal !== undefined) {
      isUpdating = true;
      draft.value = clone(newVal);
      nextTick(() => {
        isUpdating = false;
      });
    }
  });

  watch(
    () => $editor.readOnly,
    (readOnly) => {
      if (readOnly || !isHeld) return;
      isHeld = false;
      debouncedFlush(draft.value);
    },
  );

  const removePending = pendingEdits.add(debouncedFlush.flush);

  onUnmounted(() => {
    debouncedFlush.flush();
    // Nothing is left to hold the edit. The handover saves it if it still can;
    // if it fails, the edit is there for the next save.
    if (isHeld && $editor.handingOver) write(draft.value);
    removePending();
  });

  return draft;
}
