<template>
  <div
    :id="`row-${row.id}`"
    class="project-row-wrapper"
    :class="{ 'half-width': isHalfWidthRow(row), hidden: !isVisible }"
  >
    <StyleRow
      v-if="row.isPrivateStyling"
      :styles="row.styling!"
      :container="`#row-${row.id}`"
    />
    <div
      class="project-row"
      :class="{ hasPrivateStyling: row.isPrivateStyling }"
    >
      <div class="row-intro" :class="templateClass">
        <ViewImage
          v-if="hasImage"
          class="row-image"
          :element="row"
          :always-enable="false"
        />
        <div
          v-if="hasTitle || hasTitleText || row.isButtonRow"
          class="row-header"
        >
          <RichText v-if="hasTitle" class="row-title" :text="row.title" />
          <RichText
            v-if="hasTitleText && !display?.hideRowText"
            class="row-text"
            :text="row.titleText"
          />
          <RowButton v-if="row.isButtonRow" :row="row" />
        </div>
      </div>
      <!-- A plain list: the loader never drops an item that leaves it -->
      <div
        v-if="row.isResultRow && isVisible"
        class="row g-2"
        :class="[justifyClass, { 'obj-height-natural': !equaliseHeights }]"
      >
        <div
          v-for="pick in picks"
          :key="pick.obj.id"
          class="result-pick"
          :class="getSizeClasses(pick.obj, row)"
        >
          <RichText
            v-if="row.resultShowRowTitle"
            class="result-row-title"
            :text="pick.row.title"
          />
          <ViewProjectObj
            :obj="pick.obj"
            :row="row"
            :display="display"
            :template="objTemplateOverride"
            force-width="result-card"
          />
        </div>
      </div>
      <CollectionLoader
        v-else-if="!row.isResultRow && row.objects.length > 0"
        :is-visible="isVisible"
        :items="row.objects"
        :step="10"
        :wrapper="{
          tag: 'div',
          props: {
            class: [
              'row g-2',
              justifyClass,
              { 'obj-height-natural': !equaliseHeights },
            ],
          },
        }"
      >
        <template #item="{ item }">
          <ViewProjectObj
            :key="item.id"
            :obj="item"
            :row="row"
            :display="display"
            :template="objTemplateOverride"
            picture-controls
          />
        </template>
        <template #loader>
          <div
            class="row g-2"
            :class="[justifyClass, { 'obj-height-natural': !equaliseHeights }]"
          >
            <div
              v-for="obj in row.objects"
              :key="obj.id"
              :class="getSizeClasses(obj, row)"
            >
              <Skeleton width="100%" height="200px" />
            </div>
          </div>
        </template>
      </CollectionLoader>
    </div>
  </div>
</template>

<script setup lang="ts">
import { isNotEmpty } from 'ramda';
import { computed } from 'vue';

import RowButton from '~/components/viewer/RowButton.vue';
import StyleRow from '~/components/viewer/style/StyleRow.vue';
import CollectionLoader from '~/components/viewer/utils/CollectionLoader.vue';
import RichText from '~/components/viewer/utils/RichText.vue';
import { usePoints } from '~/composables/viewer/usePoints';
import { useViewerProjectRefs } from '~/composables/viewer/useViewerProjectStore';
import type { ProjectRow } from '~/lib/types/v1';
import { buildConditions } from '~/lib/viewer/conditions';
import type { DisplaySettings } from '~/lib/viewer/displaySettings';
import {
  isHalfWidthRow,
  resolveObjectTemplate,
  rowJustifyClass,
  rowTemplateClass,
} from '~/lib/viewer/layout/rowLayout';
import { getSizeClasses } from '~/lib/viewer/layout/sizes';
import { resultChoices } from '~/lib/viewer/resultRow';

const $props = defineProps<{
  row: ProjectRow;
  display?: DisplaySettings;
}>();

const { project, projectRows, selected, activeIds } = useViewerProjectRefs();
const { points } = usePoints();

const condition = computed(() => buildConditions($props.row));
const isVisible = computed(() =>
  condition.value(activeIds.value, points.value),
);

// Legacy `styling.objectHeight` (global, default true): equalises choice
// heights within a row. When explicitly false, choices keep their natural
// height. Matches `imageCyoaViewer/Row.vue` which only reads the global flag.
const equaliseHeights = computed(
  () => project.value?.data.styling.objectHeight !== false,
);

const picks = computed(() =>
  $props.row.isResultRow
    ? resultChoices(projectRows.value, selected.value, $props.row)
    : [],
);

const hasImage = computed(
  () => !!$props.row.image && !$props.display?.hideRowImages,
);
const templateClass = computed(() =>
  rowTemplateClass($props.row.template, hasImage.value),
);
const hasTitle = computed(() => isNotEmpty($props.row.title));
const hasTitleText = computed(() => isNotEmpty($props.row.titleText));

const justifyClass = computed(() => rowJustifyClass($props.row.rowJustify));
const objTemplateOverride = computed(() => resolveObjectTemplate($props.row));
</script>

<style lang="scss">
.project-row-wrapper.hidden {
  display: none;
}

.project-row {
  // Prevents collapsing margins with .row-body
  display: flex;
  flex-direction: column;
  align-items: stretch;

  .row-intro {
    display: flex;
    flex-direction: column;

    &.row-template-bottom {
      flex-direction: column-reverse;
    }
  }

  // Side templates: the image takes what it needs, up to half the row or the
  // project's image width if that is less
  @media screen and (min-width: 1001px) {
    .row-intro {
      --row-image-column: fit-content(min(50%, var(--row-image-width, 100%)));

      &.row-template-left,
      &.row-template-right {
        display: grid;
        align-items: center;

        .row-header {
          grid-area: header;
        }

        .row-image {
          grid-area: image;
          width: auto;
          height: auto;
          margin-inline: 5px;

          img.image {
            width: auto;
            max-width: 100%;
          }
        }
      }

      &.row-template-left {
        grid-template-columns: var(--row-image-column) 1fr;
        grid-template-areas: 'image header';
      }

      &.row-template-right {
        grid-template-columns: 1fr var(--row-image-column);
        grid-template-areas: 'header image';
      }
    }
  }

  // The column takes the choice's width, leaving room for its row's title
  .result-pick {
    display: flex;
    flex-direction: column;

    .result-card {
      flex: 1;
    }
  }

  .margin {
    margin-top: 5px;
    margin-bottom: 5px;
  }

  .row-meta {
    display: flex;
    flex-direction: column;
  }
}
</style>
