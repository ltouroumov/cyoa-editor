import { computed } from 'vue';

import { usePoints } from '~/composables/viewer/usePoints';
import {
  useViewerProjectRefs,
  useViewerProjectStore,
} from '~/composables/viewer/useViewerProjectStore';
import { groupPackRows } from '~/lib/viewer/backpack';

export function useBackpack() {
  const store = useViewerProjectStore();
  const { selected, backpack, indexMap } = useViewerProjectRefs();
  const { points } = usePoints();

  const packRows = computed(() =>
    groupPackRows({
      lookup: store.lookup,
      backpack: backpack.value,
      indexMap: indexMap.value,
      selected: selected.value,
      points: points.value,
      buttons: store.buttons,
    }),
  );

  return { packRows };
}
