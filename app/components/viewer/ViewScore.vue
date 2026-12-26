<template>
  <div
    class="obj-score"
    :class="{ disabled: !isEnabled, 'obj-score-stacked': isStacked }"
    :style="{ color: labelColor }"
  >
    <img
      v-if="iconSrc && !pointType?.imageOnSide"
      :src="iconSrc"
      :style="iconStyle"
      alt=""
    />
    <span>{{
      score.beforeText + ' ' + displayValue + ' ' + score.afterText
    }}</span>
    <img
      v-if="iconSrc && pointType?.imageOnSide"
      :src="iconSrc"
      :style="iconStyle"
      alt=""
    />
  </div>
</template>

<script setup lang="ts">
import * as R from 'ramda';
import { isNotNil } from 'ramda';
import { computed } from 'vue';

import { useImageCache } from '~/composables/viewer/useImageCache';
import { usePoints } from '~/composables/viewer/usePoints';
import { useViewerProjectRefs } from '~/composables/viewer/useViewerProjectStore';
import type { HasImage, Score } from '~/lib/types/v1';
import { buildConditions } from '~/lib/viewer/conditions';
import { applyScoreSign } from '~/lib/viewer/points/scoreSign';
import { scoreColor } from '~/lib/viewer/style/pointStyle';

const { score } = defineProps<{ score: Score }>();

const { selectedIds, getPointType } = useViewerProjectRefs();
const { points } = usePoints();

const pointType = computed(() => getPointType.value(score.id));
const rawValue = computed(() => Number.parseInt(score.value) || 0);
const displayValue = computed<string>(() =>
  applyScoreSign(rawValue.value, pointType.value),
);
const labelColor = computed(() => scoreColor(rawValue.value, pointType.value));

const { loadImageSrc } = useImageCache();
const iconSrc = ref<string | null>(null);
watch(
  () => (pointType.value?.iconIsOn ? pointType.value.image : undefined),
  async (image) => {
    iconSrc.value = image ? await loadImageSrc({ image } as HasImage) : null;
  },
  { immediate: true },
);
const iconStyle = computed(() => ({
  width: `${Number.parseFloat(pointType.value?.iconWidth ?? '') || 16}px`,
  height: `${Number.parseFloat(pointType.value?.iconHeight ?? '') || 16}px`,
}));
const isStacked = computed(
  () => Boolean(iconSrc.value) && !pointType.value?.imageSidePlacement,
);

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
