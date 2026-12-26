<template>
  <DynamicStyles :stylesheet="stylesheet" />
</template>

<script setup lang="ts">
import DynamicStyles from '~/components/utils/DynamicStyles.vue';
import { useSettingRefs } from '~/composables/viewer/useSettingStore';
import type { ProjectStyles } from '~/lib/types/v1/styles';
import {
  ObjStylesGen,
  ProjectStylesGen,
  RowStylesGen,
  createStyles,
} from '~/lib/viewer/style/engine';
import { withoutRemoteImages } from '~/lib/viewer/style/remoteImages';

const { styles } = defineProps<{ styles: ProjectStyles }>();

const generators = [
  new ProjectStylesGen(),
  new RowStylesGen({ global: true }),
  new ObjStylesGen({ global: true }),
];
const { hideRemoteImages } = useSettingRefs();
const stylesheet = computed(() => {
  return createStyles(
    withoutRemoteImages(styles, hideRemoteImages.value),
    generators,
  );
});
</script>

<style lang="scss">
.score-strip {
  background-color: var(--bar-bg-color);
  margin: var(--bar-margin);
  padding: var(--bar-padding);

  .score {
    color: var(--bar-color);
    font-family: var(--bar-font);
    font-size: var(--bar-size);
    margin: var(--bar-text-margin);
    padding: var(--bar-text-padding);
  }
  .score-text.positive {
    color: var(--bar-pos-color, var(--bar-color));
  }
  .score-text.negative {
    color: var(--bar-neg-color, var(--bar-color));
  }
}

.backpack-container .score-strip {
  // The strip's text is light here, so it needs a dark ground of its own
  background-color: var(--bar-bg-color, var(--p-surface-900));
}

.project-row {
  background-color: var(--row-body-bg-color);
  background-image: var(--row-body-bg-image);
  background-repeat: repeat;

  .row-title {
    font-family: var(--row-title-font);
    font-size: var(--row-title-size);
    text-align: var(--row-title-align);
    color: var(--row-title-color);
  }
  .row-text {
    font-family: var(--row-text-font);
    text-align: var(--row-text-align);
    font-size: var(--row-text-size);
    color: var(--row-text-color);
    padding: var(--row-text-padding-x) var(--row-text-padding-y);
  }
  .row-image {
    width: var(--row-image-width);
    margin-top: var(--row-image-margin-top);
    margin-bottom: var(--row-image-margin-bottom);
    margin-left: auto;
    margin-right: auto;

    img {
      border-radius: inherit;
    }

    overflow: var(--row-img-overflow);
    border: var(--row-img-border);
    border-radius: var(--row-img-border-radius);
  }
  .row-header {
    background-color: var(--row-bg-color);
    background-image: var(--row-bg-image);
    background-repeat: repeat;
    margin-left: var(--row-margin);
    margin-right: var(--row-margin);
    border: var(--row-border);
    border-radius: var(--row-border-radius);
    filter: var(--row-filter);
    // Clips to the rounded corners; `auto` keeps the margins from collapsing
    overflow: var(--row-overflow, auto);
  }

  margin: var(--row-body-margin);
}

.project-obj.obj-default {
  background-color: var(--obj-bg-color);
  background-image: var(--obj-bg-image);
  background-repeat: repeat;

  .obj-title {
    font-family: var(--obj-title-font);
    font-size: var(--obj-title-size);
    color: var(--obj-title-color);
    text-align: var(--obj-title-align);
  }
  .obj-text {
    font-family: var(--obj-text-font);
    text-align: var(--obj-text-align);
    color: var(--obj-text-color);
    padding: var(--obj-text-padding);
    font-size: var(--obj-text-size);
  }
  // `.image` is the choice image drawn by ViewImage
  .obj-image-container img.image,
  .obj-image {
    display: block;
    margin-left: auto;
    margin-right: auto;
    border: var(--obj-img-border);
    border-radius: var(--obj-img-border-radius);
    overflow: var(--obj-img-overflow);
    width: var(--obj-image-width);
    margin-top: var(--obj-image-margin-top);
    margin-bottom: var(--obj-image-margin-bottom);
    object-fit: var(--obj-img-object-fit);
    height: var(--obj-img-object-height);
  }
  .addon {
    .text {
      font-family: var(--obj-addon-text-font);
      font-size: var(--obj-addon-text-size);
      color: var(--obj-addon-text-color);
      text-align: var(--obj-addon-text-align);
      padding: var(--obj-text-padding);
    }

    .title {
      font-family: var(--obj-addon-title-font);
      font-size: var(--obj-addon-title-size);
      color: var(--obj-addon-title-color);
      text-align: var(--obj-addon-title-align);
    }

    &.disabled {
      background-color: var(--obj-addon-disabled-bg-color);
      filter: var(--obj-addon-disabled-filter);
    }
  }

  .obj-select-multi {
    font-family: var(--obj-multi-font);
    font-size: var(--obj-multi-size);
    color: var(--obj-score-color);
  }

  .obj-score,
  .obj-requirements {
    font-family: var(--obj-score-font), sans-serif;
    font-size: var(--obj-score-size);
    text-align: var(--obj-score-align);
    color: var(--obj-score-color);
  }

  /* FIXME: Disabled as it messes up parent columns, appears related to grid.css
  margin: var(--obj-margin);
  */

  border: var(--obj-border);
  border-radius: var(--obj-border-radius);
  filter: var(--obj-filter);

  &.selected {
    background-color: var(--obj-selected-bg-color, var(--obj-bg-color));
    background-image: var(--obj-selected-bg-image);
    filter: var(--obj-selected-filter);
  }
  &.disabled {
    background-color: var(--obj-disabled-bg-color, var(--obj-bg-color));
    background-image: var(--obj-disabled-bg-image);
    filter: var(--obj-disabled-filter);
  }
}
</style>
