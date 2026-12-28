<template>
  <div
    class="project-obj obj-details w-full lg:w-[60rem] h-full overflow-auto flex flex-col md:flex-row relative"
  >
    <div
      v-if="imageSrc && !display.hideObjectImages"
      class="obj-image-wrapper absolute top-0 left-0 right-0 bottom-0 overflow-hidden z-0"
    >
      <img
        class="obj-image w-full"
        :decoding="`sync`"
        :loading="`eager`"
        :src="imageSrc"
        :alt="stripHtml(expand(obj.title))"
      />
    </div>

    <div
      class="obj-image-gradient-content absolute top-0 left-0 bottom-0 w-full md:w-2/3 h-3/4 md:h-full z-5"
    />
    <div
      class="obj-image-gradient-controls absolute md:top-0 right-0 bottom-0 w-full md:w-1/3 md:h-full h-1/4 z-5"
    />

    <div class="overflow-auto w-auto md:w-2/3 h-3/4 md:h-auto relative z-10">
      <MainDetails
        :class="{ hidden: showTab !== 'main' }"
        :row="row"
        :obj="obj"
      />
      <AddonDetails
        v-if="showTab === 'addon' && showAddon !== null"
        :addon="showAddon.data"
        :index="showAddon.index"
        :obj-id="obj.id"
      />
    </div>
    <div
      class="obj-details-controls flex flex-col gap-2 md:w-1/3 h-1/4 md:h-auto relative z-10 p-2 md:pt-[120px] overflow-auto"
    >
      <div
        class="details-entry flex flex-row items-center gap-2"
        @click="selectTab('main')"
      >
        <div
          class="size-4 flex-none iconify carbon--cube"
          :class="{ 'text-emerald-500': isChoiceSelected }"
        />
        <RichText class="flex-auto label font-bold" :text="obj.title" />
        <div
          class="size-4 iconify carbon--chevron-left"
          :class="{ invisible: showTab !== 'main' }"
        />
      </div>
      <div class="my-1 border-t sep"></div>
      <div v-if="obj.addons.length === 0" class="flex flex-col">
        <span class="text-surface-700">No Addons</span>
      </div>
      <div
        v-for="(addon, idx) in obj.addons"
        :key="idx"
        class="details-entry flex flex-col items-start cursor-pointer"
        @click="selectTab('addon', idx)"
      >
        <div v-if="idx > 0" class="mb-2 px-6 w-full">
          <div class="border-t sep w-full"></div>
        </div>
        <div class="flex flex-row items-center gap-2 w-full">
          <div
            class="size-4 flex-none iconify carbon--hexagon-vertical-outline"
            :class="{ 'text-emerald-500': addonStates[idx].value }"
          />
          <RichText class="flex-auto label" :text="addon.title" />
          <div
            class="size-4 iconify carbon--chevron-left"
            :class="{
              invisible: !(showTab === 'addon' && showAddonIdx === idx),
            }"
          />
        </div>
        <div class="reqs mx-6 text-surface-500 text-sm">
          <ViewRequirements
            :requireds="addon.requireds"
            :show-always="true"
            class="left"
          />
        </div>
      </div>
    </div>
    <slot name="right" />
  </div>
</template>

<script setup lang="ts">
import * as R from 'ramda';
import type { ComputedRef } from 'vue';

import AddonDetails from '~/components/viewer/details/AddonDetails.vue';
import MainDetails from '~/components/viewer/details/MainDetails.vue';
import RichText from '~/components/viewer/utils/RichText.vue';
import { useImageCache } from '~/composables/viewer/useImageCache';
import { usePoints } from '~/composables/viewer/usePoints';
import {
  useViewerProjectRefs,
  useViewerProjectStore,
} from '~/composables/viewer/useViewerProjectStore';
import { useWords } from '~/composables/viewer/useWords';
import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import { isAddonEnabled } from '~/lib/viewer/addons';
import type { DisplaySettings } from '~/lib/viewer/displaySettings';
import { displayedImage } from '~/lib/viewer/pictures/values';
import { stripHtml } from '~/lib/viewer/text';

const store = useViewerProjectStore();
const { activeIds, pictures, selected } = useViewerProjectRefs();
const { loadImageSrc } = useImageCache();
const { points } = usePoints();
const { expand } = useWords();

const $props = defineProps<{
  row: ProjectRow;
  obj: ProjectObj;
  display: DisplaySettings;
}>();

const showTab = ref<'main' | 'addon'>('main');
const showAddonIdx = ref<number>(-1);
const showAddon = computed(() => ({
  index: showAddonIdx.value,
  data: $props.obj.addons[showAddonIdx.value],
}));

// Image cache integration
const imageSrc = computedAsync(
  async () => {
    const shown = displayedImage($props.obj, pictures.value[$props.obj.id]);
    if (showTab.value === 'main' && shown.image) {
      return await loadImageSrc(shown);
    } else if (
      showTab.value === 'addon' &&
      $props.obj.addons[showAddonIdx.value].image
    ) {
      console.log('Loading addon image', showAddonIdx.value);
      return await loadImageSrc($props.obj.addons[showAddonIdx.value]);
    }
    return null;
  },
  null, // initial value
);

const addonStates = computed(() => {
  const states: Record<number, ComputedRef<boolean>> = {};
  for (let idx = 0; idx < R.length($props.obj.addons); idx++) {
    const addon = $props.obj.addons[idx];
    const isEnabled = computed(() =>
      isAddonEnabled(addon, activeIds.value, points.value),
    );
    states[idx] = isEnabled;
  }
  return states;
});

const isChoiceSelected = computed<boolean>(() => {
  return R.has($props.obj.id, selected.value);
});

function selectTab(tab: 'main' | 'addon', idx?: number) {
  if (tab === 'main') {
    showTab.value = 'main';
    showAddonIdx.value = -1;
  } else if (tab === 'addon') {
    showTab.value = 'addon';
    showAddonIdx.value = idx ?? -1;
  }
}
</script>

<style scoped lang="scss">
.project-obj.obj-details {
  background-color: var(--obj-bg-color);
  border: var(--obj-border);
  border-radius: var(--obj-border-radius);

  --bg-gradient: linear-gradient(
    180deg,
    rgba(from var(--obj-bg-color) r g b / 50%) 0px,
    rgba(from var(--obj-bg-color) r g b / 75%) 100px,
    rgba(from var(--obj-bg-color) r g b / 90%) 150px,
    rgba(from var(--obj-bg-color) r g b / 100%) 200px,
    rgba(from var(--obj-bg-color) r g b / 100%) 100%
  );
}

.obj-image-gradient-content {
  background-image: var(--bg-gradient);

  &:has(~ div .obj-addon-details.disabled:not(.hidden)) {
    --bg-gradient: linear-gradient(
      180deg,
      rgba(from var(--obj-addon-disabled-bg-color) r g b / 0%) 0px,
      rgba(from var(--obj-addon-disabled-bg-color) r g b / 75%) 100px,
      rgba(from var(--obj-addon-disabled-bg-color) r g b / 75%) 150px,
      rgba(from var(--obj-addon-disabled-bg-color) r g b / 100%) 250px,
      var(--obj-addon-disabled-bg-color) 100%
    );
  }

  &:has(~ div .obj-details-contents.selected:not(.hidden)) {
    --bg-gradient: linear-gradient(
      180deg,
      rgba(from var(--obj-selected-bg-color) r g b / 0%) 0px,
      rgba(from var(--obj-selected-bg-color) r g b / 75%) 100px,
      rgba(from var(--obj-selected-bg-color) r g b / 75%) 150px,
      rgba(from var(--obj-selected-bg-color) r g b / 100%) 250px,
      var(--obj-selected-bg-color) 100%
    );
  }
  &:has(~ div .obj-details-contents.disabled) {
    --bg-gradient: linear-gradient(
      180deg,
      rgba(from var(--obj-disabled-bg-color) r g b / 0%) 0px,
      rgba(from var(--obj-disabled-bg-color) r g b / 75%) 100px,
      rgba(from var(--obj-disabled-bg-color) r g b / 75%) 150px,
      rgba(from var(--obj-disabled-bg-color) r g b / 100%) 250px,
      var(--obj-disabled-bg-color) 100%
    );
  }
}
.obj-image-gradient-controls {
  background-image: var(--bg-gradient);
}

.obj-details-controls {
  //background-image: var(--bg-gradient);
  color: var(--obj-title-color);

  .details-entry {
    font-family: var(--obj-title-font) sans-serif;
    color: var(--obj-title-color);
  }
}

.sep {
  border-color: var(--p-surface-500);
}

.label {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
