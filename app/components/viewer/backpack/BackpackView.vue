<template>
  <div ref="backpackRef" class="backpack-container">
    <div v-if="showTitle" class="project-title text-primary text-3xl">
      {{ project?.projectName }}
    </div>
    <div class="pack-info-container">
      <div class="pack-scores text-surface-0">
        <ViewScoreStatus :vertical="verticalScore" />
      </div>
    </div>
    <div
      v-for="{ packRow, choices, scores } in packRows"
      :id="`pack-row-${packRow.id}`"
      :key="packRow.id"
      class="pack-row"
    >
      <StyleRow
        v-if="packRow.isPrivateStyling && packRow.styling"
        :styles="packRow.styling"
        :container="`#pack-row-${packRow.id}`"
      />
      <div
        class="project-row"
        :class="{ hasPrivateStyling: packRow.isPrivateStyling }"
      >
        <ViewImage
          v-if="packRow.image && !display.hideRowImages"
          class="row-image"
          :element="packRow"
          :always-enable="true"
        />
        <div class="row-header text-primary">
          <div class="pack-row-title-container">
            <!-- eslint-disable-next-line vue/no-v-html -->
            <div class="row-title" v-html="formatText(packRow.title)" />
            <div class="pack-row-info">
              <RowScores :scores="scores" :horizontal="true" />
            </div>
          </div>
          <!-- eslint-disable vue/no-v-html -->
          <div
            v-if="packRow.titleText && !display.hideRowText"
            class="row-text text-surface-0"
            v-html="formatText(packRow.titleText)"
          />
          <!-- eslint-enable vue/no-v-html -->
        </div>
        <div class="row g-2">
          <ViewProjectObj
            v-for="{ obj, row } in choices"
            :key="obj.id"
            :obj="obj"
            :row="row"
            :width="packRow.objectWidth"
            :view-object="objectMode"
            :display="display"
            :allow-overflow="true"
            :show-addons="true"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import RowScores from '~/components/viewer/RowScores.vue';
import StyleRow from '~/components/viewer/style/StyleRow.vue';
import { useBackpack } from '~/composables/viewer/useBackpack';
import { useViewerProjectStore } from '~/composables/viewer/useViewerProjectStore';
import type { DisplaySettings } from '~/lib/viewer/displaySettings';
import { formatText } from '~/lib/viewer/text';
import { ViewContext } from '~/lib/viewer/viewContext';

const $props = defineProps<{
  showTitle: boolean;
  verticalScore: boolean;
  lockBackpack: boolean;
  display: DisplaySettings;
}>();

const { project } = useViewerProjectStore();
const { packRows } = useBackpack();

const objectMode = computed(() => {
  if ($props.lockBackpack) return ViewContext.BackpackDisabled;
  else return ViewContext.BackpackEnabled;
});
</script>

<style lang="scss">
// Choice cards are size containers, so the export wrappers, which shrink to
// fit, would otherwise collapse around them
.backpack-container {
  width: 100%;
}

.pack-info-container {
  display: flex;
  flex-direction: row;
  justify-content: end;
  position: relative;

  .pack-scores {
    margin-bottom: 0.5rem;
  }
}

.pack-row {
  padding: 0;
  margin-bottom: 0.5rem;

  .pack-row-title-container {
    padding: 0 0.5rem;
    display: flex;
    flex-direction: row;
    justify-content: space-between;
    align-items: center;
  }

  // The point tally sits beside the title, so any other alignment is off centre.
  // `.project-row` outweighs the project's own title alignment.
  .project-row .row-title {
    text-align: left;
  }

  .row-title {
    font-weight: bolder;
    margin-bottom: 0.2rem;
    flex-grow: 1;
  }

  .choice {
    padding-left: 0;
    padding-right: 0;
  }
}
</style>
