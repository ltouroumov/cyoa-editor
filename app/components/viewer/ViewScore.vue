<template>
  <div class="obj-score" :class="{ disabled: !isEnabled }">
    {{ score.beforeText + ' ' + displayValue + ' ' + score.afterText }}
  </div>
</template>

<script setup lang="ts">
import * as R from 'ramda';
import { isNotNil } from 'ramda';
import { computed } from 'vue';

import { usePoints } from '~/composables/viewer/usePoints';
import { useViewerProjectRefs } from '~/composables/viewer/useViewerProjectStore';
import type { Score } from '~/lib/types/v1';
import { buildConditions } from '~/lib/viewer/conditions';
import { applyScoreSign } from '~/lib/viewer/points/scoreSign';

const { score } = defineProps<{ score: Score }>();

const { selectedIds, getPointType } = useViewerProjectRefs();
const { points } = usePoints();

const displayValue = computed<string>(() => {
  const raw = Number.parseInt(score.value) || 0;
  return applyScoreSign(raw, getPointType.value(score.id));
});

const condition = buildConditions(score);
const isEnabled = computed<boolean>(() => {
  const pointType = getPointType.value(score.id);
  return (
    condition(selectedIds.value, points.value) &&
    (isNotNil(pointType)
      ? R.isEmpty(pointType.activatedId) ||
        R.includes(pointType.activatedId, selectedIds.value)
      : true)
  );
});
</script>

<style lang="scss">
.obj-score {
  display: flex;
  flex-direction: row;
  gap: 5px;

  &.disabled {
    color: darkgray;
    display: none !important;
  }
}
</style>
