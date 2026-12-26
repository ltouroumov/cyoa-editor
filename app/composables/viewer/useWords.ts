import { defineStore, storeToRefs } from 'pinia';
import * as R from 'ramda';
import { computed } from 'vue';

import { usePoints } from '~/composables/viewer/usePoints';
import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import { createExpander, resolveWordValues } from '~/lib/viewer/words';
import type { Expand } from '~/lib/viewer/words';

// A store so that the phrases are resolved once and shared by every text.
const useWordsStore = defineStore('words', () => {
  const store = useViewerProjectStore();
  const { points } = usePoints();

  const values = computed<Record<string, string>>((previous) => {
    const words = store.project?.data.words;
    const next = words?.length
      ? resolveWordValues({
          words,
          selected: store.selected,
          points: points.value,
          getObject: store.getObject,
        })
      : {};
    // Keeping the object when nothing changed spares every text a re-render.
    return previous && R.equals(previous, next) ? previous : next;
  });

  const expand = computed<Expand>(() => createExpander(values.value));

  return { expand };
});

export function useWords() {
  const { expand } = storeToRefs(useWordsStore());

  return { expand };
}
