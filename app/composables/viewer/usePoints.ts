import { defineStore, storeToRefs } from 'pinia';
import * as R from 'ramda';
import { computed } from 'vue';

import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import type { Selections } from '~/lib/types/viewer/selection';
import {
  computePointTotals,
  computeSelectionScores,
} from '~/lib/viewer/points/totals';

// A store so that the totals are computed once and shared: every choice, score
// and requirement reads them.
const usePointsStore = defineStore('points', () => {
  const store = useViewerProjectStore();

  const pointsForSelection = (selected: Selections) =>
    computePointTotals(store.lookup, selected, store.buttons);

  const computePointsForSelection = (
    selected: Selections,
    globalSelected?: Selections,
  ) =>
    computeSelectionScores(
      store.lookup,
      selected,
      globalSelected,
      store.buttons,
    );

  const points = computed<Record<string, number>>(() =>
    pointsForSelection(R.clone(store.selected)),
  );

  return { points, pointsForSelection, computePointsForSelection };
});

export function usePoints() {
  const pointsStore = usePointsStore();
  const { points } = storeToRefs(pointsStore);
  const { pointsForSelection, computePointsForSelection } = pointsStore;

  return { points, pointsForSelection, computePointsForSelection };
}
