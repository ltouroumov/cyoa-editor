<template>
  <div v-if="!isHidden" :id="`obj-${obj.id}`" :class="objClass">
    <StyleObj
      v-if="obj.isPrivateStyling && obj.styling"
      :styles="obj.styling"
      :obj-id="obj.id"
    />
    <div
      ref="objContainerRef"
      class="project-obj obj-default"
      :class="{
        selected: isSelected && !isInBackpack,
        disabled: !isEnabled,
        notSelectable: isUnclickable(obj) || row.isInfoRow,
        canToggle: canToggle,
        hideDisabledAddons: $props.display?.hideDisabledAddons,
        hasPrivateStyling: obj.isPrivateStyling,
      }"
      @click="toggle"
    >
      <div
        class="project-obj-content"
        :class="[objTemplateClass, objHeightClass]"
      >
        <div v-if="hasImage" class="obj-image-container">
          <ViewImage :element="shown" :always-enable="alwaysEnable" />
        </div>
        <div class="obj-body">
          <div class="obj-header">
            <RichText class="obj-title" :text="obj.title" />
            <ProjectObjMulti
              v-if="obj.isSelectableMultiple"
              :obj="obj"
              :can-toggle="canToggle"
            />
            <ViewScores
              v-if="!display?.hideObjectScores"
              :scores="obj.scores"
            />
            <ViewRequirements
              v-if="!display?.hideObjectRequirements"
              :requireds="obj.requireds"
              :enable-show-more="!display?.hideObjectRequirementMore"
              :show-active="!display?.hideObjectRequirementStatus"
              @show-more="showParents()"
            />
            <PictureButton
              v-if="pictureControls && obj.isImageUpload"
              :obj="obj"
              :disabled="!isEnabled"
            />
          </div>
          <div
            ref="objContentRef"
            class="obj-content"
            :class="{ 'hide-overflow': objHideOverflow }"
          >
            <RichText
              v-if="obj.text && !display?.hideObjectText && !row.textIsRemoved"
              class="obj-text"
              :text="obj.text"
            />
            <div v-if="objShowAddons" class="obj-addons">
              <LazyViewAddon
                v-for="(addon, idx) in obj.addons"
                :key="idx"
                :index="idx"
                :addon="addon"
                :obj-id="obj.id"
                :display="display"
                :view-object="viewObject"
              />
            </div>
          </div>
        </div>
      </div>
      <div
        class="obj-controls"
        :class="{
          show: showControls,
          floating: showFloatingControls,
          sticky: showStickyControls,
        }"
        @click.stop.prevent="showMore()"
      >
        <div
          class="controls flex flex-row justify-center items-center cursor-pointer py-1"
        >
          <div class="scroll-btn flex flex-row items-center">
            <div
              class="iconify size-6 carbon--zoom-in bg-surface-200 text-surface-200"
            />
            <span v-if="isNotEmpty(obj.addons)">
              {{ length(obj.addons) }}
              {{ length(obj.addons) > 1 ? 'Addons' : 'Addon' }} ...
            </span>
            <span v-else>More ...</span>
          </div>
        </div>
        <div
          v-if="showStickyControls || showFloatingControls"
          class="background"
        ></div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { isEmpty, isNotEmpty, isNotNil, length } from 'ramda';

import StyleObj from './style/StyleObj.vue';

import PictureButton from '~/components/viewer/PictureButton.vue';
import ProjectObjMulti from '~/components/viewer/ProjectObjMulti.vue';
import RichText from '~/components/viewer/utils/RichText.vue';
import ViewScores from '~/components/viewer/ViewScores.vue';
import { useObject } from '~/composables/viewer/useObject';
import {
  useViewerProjectRefs,
  useViewerProjectStore,
} from '~/composables/viewer/useViewerProjectStore';
import { useViewerStore } from '~/composables/viewer/useViewerStore';
import type { ProjectObj, ProjectRow } from '~/lib/types/v1';
import {
  hasDetails,
  isUnclickable,
  objectHeightClass,
  objectTemplateClass,
} from '~/lib/viewer/choiceView';
import type { DisplaySettings } from '~/lib/viewer/displaySettings';
import { resolveReqFilterVisible } from '~/lib/viewer/layout/reqFilterVisible';
import { getSizeClasses } from '~/lib/viewer/layout/sizes';
import { displayedImage } from '~/lib/viewer/pictures/values';
import { ViewContext } from '~/lib/viewer/viewContext';

const LazyViewAddon = defineAsyncComponent(() => import('./ViewAddon.vue'));

const $props = defineProps<{
  row: ProjectRow;
  obj: ProjectObj;
  viewObject?: ViewContext;
  width?: string;
  forceWidth?: string;
  template?: string;
  display?: Partial<DisplaySettings>;
  allowOverflow?: boolean;
  showAddons?: boolean;
  /** Offer to add a picture to an upload choice: main view only. */
  pictureControls?: boolean;
}>();

const _object = useObject({
  obj: computed(() => $props.obj),
  row: computed(() => $props.row),
  canToggle: computed(() => $props.viewObject !== ViewContext.BackpackDisabled),
});
const { isSelected, canToggle, toggle } = _object;

const objClass = computed(() => {
  if ($props.forceWidth) return [$props.forceWidth];
  return getSizeClasses($props.obj, $props.row, $props.width);
});
const objHeightClass = computed(() =>
  objectHeightClass($props.obj, $props.row, {
    width: $props.width,
    forceWidth: $props.forceWidth,
    allowOverflow: $props.allowOverflow,
    showObjectOverflow: $props.display?.showObjectOverflow,
  }),
);
const objHideOverflow = computed(() => {
  if ($props.allowOverflow) return false;
  if ($props.display?.showObjectOverflow) return false;
  return true;
});
const objShowAddons = computed(() => {
  if ($props.showAddons) return true;
  if ($props.display?.showObjectAddons) return true;
  return false;
});

const { pictures } = useViewerProjectRefs();
// The choice as drawn: the player's picture stands in for its own image
const shown = computed(() =>
  displayedImage($props.obj, pictures.value[$props.obj.id]),
);

const hasImage = computed(
  () =>
    isNotNil(shown.value.image) &&
    isNotEmpty(shown.value.image) &&
    !$props.display?.hideObjectImages,
);

// Allow to override the template
// Used in the search results since the object view is always single-column
const objTemplateClass = computed(() =>
  objectTemplateClass($props.template ?? $props.obj.template, hasImage.value),
);

const objContentRef = useTemplateRef('objContentRef');
const objContentSize = useElementSize(objContentRef);
const hasOverflow = computed<boolean>(() => {
  // showObjectControls is 'auto'
  // Access these properties to trigger reactivity on changes
  const _ = [objContentSize.height.value, objContentSize.width.value];
  const objContentEl = objContentRef.value;
  if (!objContentEl) return false;
  return objContentEl.scrollHeight > objContentEl.clientHeight;
});
const showControls = computed<boolean>(() => {
  if ($props.display?.showObjectControls === 'always') {
    return hasDetails($props.obj);
  } else if ($props.display?.showObjectControls === 'never') {
    return false;
  } else if (hasDetails($props.obj)) {
    // showObjectControls is 'auto'
    // Access these properties to trigger reactivity on changes
    const _ = [objContentSize.height.value, objContentSize.width.value];
    const objContentEl = objContentRef.value;
    if (!objContentEl) return false;
    return (
      !$props.allowOverflow &&
      (hasOverflow.value || isNotEmpty($props.obj.addons))
    );
  } else {
    return false;
  }
});
const showFloatingControls = computed<boolean>(() => {
  return (
    $props.display?.showObjectControls === 'auto' ||
    $props.display?.showObjectControls === 'never' ||
    (isEmpty($props.obj.text) && isEmpty($props.obj.addons))
  );
});
const showStickyControls = computed<boolean>(() => {
  return (
    $props.display?.showObjectControls === 'always' && $props.allowOverflow
  );
});

const viewerStore = useViewerStore();
const showMore = () => {
  viewerStore.showObjectDetails = { id: $props.obj.id, tab: 'details' };
};
const showParents = () => {
  viewerStore.showObjectDetails = { id: $props.obj.id, tab: 'parents' };
};

const store = useViewerProjectStore();

const isEnabled = computed<boolean>(() => {
  // Whether the object is always enabled or disabled based on the viewObject
  // Otherwise check the object conditions
  switch ($props.viewObject) {
    case ViewContext.BackpackEnabled:
    case ViewContext.BackpackDisabled:
      return true;
    default:
      return _object.isEnabled.value;
  }
});
const alwaysEnable = computed<boolean>(() => {
  switch ($props.viewObject) {
    case ViewContext.BackpackEnabled:
    case ViewContext.BackpackDisabled:
      return true;
    default:
      return false;
  }
});
const isInBackpack = computed<boolean>(() => {
  return (
    $props.viewObject === ViewContext.BackpackEnabled ||
    $props.viewObject === ViewContext.BackpackDisabled
  );
});

// Legacy `reqFilterVisibleIsOn`: a choice that fails its requirements is
// removed from the row entirely rather than shown with the blocked filter.
// `isEnabled` is forced true in Backpack contexts, so this never hides there.
const isHidden = computed<boolean>(() => {
  if (isEnabled.value) return false;
  return resolveReqFilterVisible(
    $props.obj,
    $props.row,
    store.project?.data.styling,
  );
});
</script>

<style lang="scss">
// Legacy `styling.objectHeight === false`: don't stretch choices to equal
// height within a row (see ViewProjectRow `equaliseHeights`).
.row.obj-height-natural {
  align-items: flex-start;

  .project-obj.obj-default {
    height: auto;
  }
}

.project-obj.obj-default {
  height: 100%;
  overflow: var(--obj-overflow, hidden);
  display: flex;
  flex-direction: column;
  position: relative;
  container: obj-card / inline-size;

  &.hideDisabledAddons {
    .addon.disabled {
      display: none;
    }
  }

  .project-obj-content {
    overflow: auto;
    position: relative;
    height: 100%;

    // Side templates look like this too until the card is wide enough
    display: grid;
    grid-template-columns: 1fr;
    grid-template-rows: auto auto auto;
    grid-template-areas: 'image' 'header' 'content';
    align-content: start;

    &.mh-12 {
      max-height: 1400px;
    }
    &.mh-9 {
      max-height: 1200px;
    }
    &.mh-6 {
      max-height: 1000px;
    }
    &.mh-3 {
      max-height: 900px;
    }
  }

  .obj-image-container {
    display: flex;
    flex-direction: row;
    justify-content: center;

    grid-area: image;
  }

  // Only the side templates need the header and text to move as one
  .obj-body {
    display: contents;
  }

  .obj-header {
    grid-area: header;
    margin-top: 5px;
    margin-bottom: 5px;

    .obj-title {
      margin-bottom: 5px;
      margin-left: 5px;
      margin-right: 5px;
    }

    .obj-select-multi {
      display: flex;
      flex-direction: row;
      justify-content: center;
      align-items: center;
    }
  }
  .obj-content {
    grid-area: content;

    &.hide-overflow {
      overflow-x: hidden;
      overflow-y: hidden;
    }
  }

  .obj-controls {
    visibility: hidden;

    display: flex;
    flex-direction: column;
    justify-content: center;
    align-items: center;

    // grid-area: controls;
    position: relative;

    &.floating {
      position: absolute;
      bottom: 0;
      right: 0;
      left: 0;
      z-index: 10;

      height: 3rem;
      .controls {
        padding-top: 1rem;
      }
    }

    &.sticky {
      position: sticky;
      bottom: 0;
      right: 0;
      left: 0;
      z-index: 10;

      height: 3rem;

      .controls {
        padding-top: 1rem;
      }
    }

    &.show {
      visibility: visible;
    }

    .background {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: linear-gradient(
        180deg,
        rgba(from var(--obj-bg-color, transparent) r g b / 0%) 0%,
        rgba(from var(--obj-bg-color, transparent) r g b / 75%) 1.5rem,
        rgba(from var(--obj-bg-color, transparent) r g b / 100%) 100%
      );
      z-index: -1;
    }

    .controls {
      color: var(--p-surface-200);
      z-index: 10;
    }
  }
}

// Side templates: the image takes what it needs, up to half the card or the
// project's image width if that is less
@container obj-card (min-width: 300px) {
  .project-obj.obj-default .project-obj-content {
    --obj-image-column: fit-content(min(50%, var(--obj-image-width, 100%)));

    &.obj-template-left,
    &.obj-template-right {
      grid-template-rows: auto;
      align-items: center;

      .obj-body {
        display: flex;
        flex-direction: column;
        grid-area: body;
        // Without these it grows to the full text, and nothing clips
        min-height: 0;
        max-height: 100%;
      }

      .obj-image-container {
        margin-inline: 5px;
      }

      .obj-image-container .image-wrapper {
        width: auto;
        height: auto;
      }

      .obj-image-container img.image {
        width: auto;
        max-width: 100%;
      }
    }

    &.obj-template-left {
      grid-template-columns: var(--obj-image-column) 1fr;
      grid-template-areas: 'image body';
    }

    &.obj-template-right {
      grid-template-columns: 1fr var(--obj-image-column);
      grid-template-areas: 'body image';
    }
  }
}

@media screen and (min-width: 768px) {
  $widths: (
    20: 20%,
    14: 14%,
    12: 12%,
    11: 11%,
    10: 10%,
    9: 9%,
  );

  @each $width, $size in $widths {
    .w-md-#{$width} {
      flex: 0 0 $size !important;
      max-width: $size !important;
    }
  }
}
</style>
