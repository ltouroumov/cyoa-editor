<template>
  <div
    class="obj-score"
    :class="{ disabled: !isEnabled }"
    :style="{ color: labelColor }"
  >
    <img
      v-if="iconSrc && placement === 'start'"
      :src="iconSrc"
      :style="iconStyle"
      class="obj-score-icon"
      alt=""
    />
    <span>
      {{ score.beforeText }}
      <img
        v-if="iconSrc && placement === 'beforeValue'"
        :src="iconSrc"
        :style="iconStyle"
        class="obj-score-icon"
        alt=""
      />
      {{ displayValue }}
      <img
        v-if="iconSrc && placement === 'afterValue'"
        :src="iconSrc"
        :style="iconStyle"
        class="obj-score-icon"
        alt=""
      />
      {{ score.afterText }}
    </span>
    <img
      v-if="iconSrc && placement === 'end'"
      :src="iconSrc"
      :style="iconStyle"
      class="obj-score-icon"
      alt=""
    />
  </div>
</template>

<script setup lang="ts">
import * as R from 'ramda';
import { isNotNil } from 'ramda';
import { computed } from 'vue';

import { ImageSourceKey } from '~/composables/viewer/backpackImageSource';
import { useImageCache } from '~/composables/viewer/useImageCache';
import { usePoints } from '~/composables/viewer/usePoints';
import { useViewerProjectRefs } from '~/composables/viewer/useViewerProjectStore';
import type { HasImage, Score } from '~/lib/types/v1';
import { buildConditions } from '~/lib/viewer/conditions';
import { applyScoreSign } from '~/lib/viewer/points/scoreSign';
import { iconPlacement, scoreColor } from '~/lib/viewer/style/pointStyle';

const { score } = defineProps<{ score: Score }>();

const { activeIds, getPointType } = useViewerProjectRefs();
const { points } = usePoints();

const pointType = computed(() => getPointType.value(score.id));
const rawValue = computed(() => Number.parseInt(score.value) || 0);
const displayValue = computed<string>(() =>
  applyScoreSign(rawValue.value, pointType.value),
);
const labelColor = computed(() => scoreColor(rawValue.value, pointType.value));

const { loadImageSrc } = useImageCache();
// So that an export waits for the icon, and addresses it its own way
const imageSource = inject(ImageSourceKey, loadImageSrc);
const iconSrc = ref<string | null>(null);
watch(
  () => (pointType.value?.iconIsOn ? pointType.value.image : undefined),
  async (image) => {
    iconSrc.value = image ? await imageSource({ image } as HasImage) : null;
  },
  { immediate: true },
);
const iconStyle = computed(() => ({
  width: `${Number.parseFloat(pointType.value?.iconWidth ?? '') || 16}px`,
  height: `${Number.parseFloat(pointType.value?.iconHeight ?? '') || 16}px`,
}));
const placement = computed(() => iconPlacement(pointType.value));

const condition = buildConditions(score);
const isEnabled = computed<boolean>(() => {
  const pointType = getPointType.value(score.id);
  return (
    condition(activeIds.value, points.value) &&
    (isNotNil(pointType)
      ? R.isEmpty(pointType.activatedId) ||
        R.includes(pointType.activatedId, activeIds.value)
      : true)
  );
});
</script>

<style lang="scss">
.obj-score {
  display: flex;
  flex-direction: row;
  gap: 5px;

  // Images are blocks by default, which would break the label apart
  .obj-score-icon {
    display: inline-block;
    vertical-align: middle;
  }

  &.disabled {
    color: darkgray;
    display: none !important;
  }
}
</style>
