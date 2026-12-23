<template>
  <div :id="`row-${row.id}`" class="project-row-wrapper">
    <StyleRow
      v-if="row.isPrivateStyling"
      :styles="row.styling!"
      :row-id="row.id"
    />
    <div
      class="project-row"
      :class="{ hidden: !isVisible, hasPrivateStyle: row.isPrivateStyling }"
    >
      <ViewImage
        v-if="row.image && !display?.hideRowImages"
        class="row-image"
        :element="row"
        :always-enable="false"
      />
      <div v-if="hasTitle || hasTitleText" class="row-header">
        <!-- eslint-disable vue/no-v-html -->
        <div v-if="hasTitle" class="row-title" v-html="formatText(row.title)" />
        <div
          v-if="hasTitleText && !display?.hideRowText"
          class="row-text"
          v-html="formatText(row.titleText ?? '')"
        />
        <!-- eslint-enable vue/no-v-html -->
      </div>
      <CollectionLoader
        v-if="row.objects.length > 0"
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

import { getSizeClasses } from '~/components/viewer/style/sizes';
import StyleRow from '~/components/viewer/style/StyleRow.vue';
import CollectionLoader from '~/components/viewer/utils/CollectionLoader.vue';
import { buildConditions } from '~/composables/conditions';
import type { ProjectRow } from '~/composables/project/types/v1';
import { useProjectRefs } from '~/composables/store/project';
import type { DisplaySettings } from '~/composables/store/settings';
import { formatText } from '~/composables/text';
import {
  resolveObjectTemplate,
  rowJustifyClass,
} from '~/composables/viewer/rowLayout';
import { usePoints } from '~/composables/viewer/usePoints';

const $props = defineProps<{
  row: ProjectRow;
  display?: DisplaySettings;
}>();

const { project, selectedIds } = useProjectRefs();
const { points } = usePoints();

const condition = computed(() => buildConditions($props.row));
const isVisible = computed(() =>
  condition.value(selectedIds.value, points.value),
);

// Legacy `styling.objectHeight` (global, default true): equalises choice
// heights within a row. When explicitly false, choices keep their natural
// height. Matches `imageCyoaViewer/Row.vue` which only reads the global flag.
const equaliseHeights = computed(
  () => project.value?.data.styling.objectHeight !== false,
);

const hasTitle = computed(() => isNotEmpty($props.row.title));
const hasTitleText = computed(() => isNotEmpty($props.row.titleText));

const justifyClass = computed(() => rowJustifyClass($props.row.rowJustify));
const objTemplateOverride = computed(() => resolveObjectTemplate($props.row));
</script>

<style lang="scss">
.project-row {
  // Prevents collapsing margins with .row-body
  display: flex;
  flex-direction: column;
  align-items: stretch;

  &.hidden {
    display: none;
  }

  .margin {
    margin-top: 5px;
    margin-bottom: 5px;
  }

  .row-meta {
    display: flex;
    flex-direction: column;
  }

  .row-header {
    overflow: auto;
  }
}
</style>
