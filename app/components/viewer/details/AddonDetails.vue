<template>
  <div
    class="obj-addon-details pt-[60px] md:pt-[120px]"
    :class="{ disabled: !isEnabled }"
  >
    <div class="obj-header">
      <div class="title">{{ addon.title }}</div>
      <ViewRequirements
        :requireds="addon.requireds"
        :show-always="true"
        :enable-show-more="true"
        @show-more="showParents()"
      />
    </div>
    <!-- eslint-disable vue/no-v-html -->
    <div class="text" v-html="formatText(addon.text)"></div>
  </div>
</template>

<script setup lang="ts">
import { isEmpty, isNil } from 'ramda';

import { usePoints } from '~/composables/viewer/usePoints';
import { useViewerProjectRefs } from '~/composables/viewer/useViewerProjectStore';
import { useViewerStore } from '~/composables/viewer/useViewerStore';
import type { ObjAddon } from '~/lib/types/v1';
import { buildConditions } from '~/lib/viewer/conditions';
import { formatText } from '~/lib/viewer/text';

const $props = defineProps<{
  objId: string;
  index: number;
  addon: ObjAddon;
}>();

const { selectedIds } = useViewerProjectRefs();
const { points } = usePoints();

const condition = computed(() => buildConditions($props.addon));
const isEnabled = computed(() =>
  condition.value(selectedIds.value, points.value),
);

const viewerStore = useViewerStore();
const showParents = () => {
  viewerStore.showObjectDetails = {
    id: $props.objId,
    addonId:
      isNil($props.addon.id) || isEmpty($props.addon.id)
        ? $props.index
        : $props.addon.id,
    tab: 'parents',
  };
};
</script>

<style scoped lang="scss">
.obj-addon-details {
  //background-image: var(--bg-gradient);

  .title {
    font-family: var(--obj-addon-title-font) sans-serif;
    font-size: var(--obj-addon-title-size);
    color: var(--obj-addon-title-color);
    text-align: var(--obj-addon-title-align);
  }

  .text {
    font-family: var(--obj-addon-text-font) sans-serif;
    font-size: var(--obj-addon-text-size);
    color: var(--obj-addon-text-color);
    text-align: var(--obj-addon-text-align);
    padding: var(--obj-text-padding);
  }

  .obj-header {
    padding-left: 10px;
    padding-right: 10px;
  }

  :deep(.obj-score),
  :deep(.obj-requirements) {
    font-family: var(--obj-score-font) sans-serif;
    font-size: var(--obj-score-size);
    text-align: var(--obj-score-align);
    color: var(--obj-score-color);
  }

  &.disabled {
    --bg-gradient: linear-gradient(
      180deg,
      rgba(from var(--obj-addon-disabled-bg-color) r g b / 0%) 0px,
      rgba(from var(--obj-addon-disabled-bg-color) r g b / 75%) 100px,
      rgba(from var(--obj-addon-disabled-bg-color) r g b / 75%) 150px,
      rgba(from var(--obj-addon-disabled-bg-color) r g b / 100%) 250px,
      var(--obj-addon-disabled-bg-color) 100%
    );
    filter: var(--obj-details-disabled-filter);
  }
}
</style>
