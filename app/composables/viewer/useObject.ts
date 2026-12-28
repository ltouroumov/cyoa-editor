import * as R from 'ramda';
import type { ComputedRef } from 'vue';

import { usePoints } from '~/composables/viewer/usePoints';
import {
  useViewerProjectRefs,
  useViewerProjectStore,
} from '~/composables/viewer/useViewerProjectStore';
import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import { isUnclickable } from '~/lib/viewer/choiceView';
import { buildConditions } from '~/lib/viewer/conditions';
import { nextAmount } from '~/lib/viewer/selection/select';
export function useObject({
  obj,
  row,
  ...options
}: {
  obj: ComputedRef<ProjectObj>;
  row?: ComputedRef<ProjectRow>;
  canToggle?: ComputedRef<boolean>;
}) {
  const store = useViewerProjectStore();
  const { activeIds, selected } = useViewerProjectRefs();
  const { points } = usePoints();

  const condition = computed(() => buildConditions(obj.value));
  const isEnabled = computed<boolean>(() => {
    return condition.value(activeIds.value, points.value);
  });
  const isSelected = computed<boolean>(() => {
    return R.has(obj.value.id, selected.value);
  });
  const canToggle = computed<boolean>(() => {
    return (
      isEnabled.value &&
      !isUnclickable(obj.value) &&
      !row?.value.isInfoRow &&
      (options.canToggle?.value ?? true)
    );
  });

  const selectedAmount = computed({
    get: () => {
      if (obj.value.isSelectableMultiple)
        return selected.value[obj.value.id] ?? 0;
      else return 0;
    },
    set: (newValue: number) => {
      if (obj.value.isSelectableMultiple) {
        const curValue = selected.value[obj.value.id] ?? 0;
        console.log(
          `Set selected amount for ${obj.value.id} to ${newValue} (was ${curValue ?? 0})`,
        );
        if (newValue > curValue) {
          store.incSelected(obj.value.id, newValue - curValue);
        } else if (newValue < curValue) {
          store.decSelected(obj.value.id, curValue - newValue);
        }
      }
    },
  });

  const minSelectedAmount = computed(() =>
    typeof obj.value.numMultipleTimesMinus === 'string'
      ? Number.parseInt(obj.value.numMultipleTimesMinus)
      : obj.value.numMultipleTimesMinus,
  );
  const maxSelectedAmount = computed(() =>
    typeof obj.value.numMultipleTimesPluss === 'string'
      ? Number.parseInt(obj.value.numMultipleTimesPluss)
      : obj.value.numMultipleTimesPluss,
  );

  // The count one more or one less pick would give
  const amountAfter = (by: number): number =>
    nextAmount(
      store.lookup,
      { selected: selected.value, ...store.buttons },
      obj.value,
      by,
    );
  const canIncrement = computed(() => amountAfter(1) > selectedAmount.value);
  const canDecrement = computed(
    () => selectedAmount.value > 0 && amountAfter(-1) < selectedAmount.value,
  );

  const toggle = () => {
    if (canToggle.value && !obj.value.isSelectableMultiple) {
      store.setSelected(obj.value.id, !isSelected.value);
    }
  };

  const increment = () => {
    if (canToggle.value) {
      store.incSelected(obj.value.id);
    }
  };
  const decrement = () => {
    if (canToggle.value) {
      store.decSelected(obj.value.id);
    }
  };

  return {
    isEnabled,
    isSelected,
    canToggle,
    selectedAmount,
    minSelectedAmount,
    maxSelectedAmount,
    canIncrement,
    canDecrement,
    toggle,
    increment,
    decrement,
  };
}
