<template>
  <div
    class="project-obj obj-horizontal flex flex-row gap-2 px-2 py-1 rounded-md"
    :class="{
      selected: isSelected,
      disabled: !isEnabled,
      canToggle: canToggle,
    }"
    @click="toggle"
  >
    <div class="grow flex flex-col gap-0">
      <div class="flex flex-row justify-between items-center">
        <RichText class="obj-title text-lg" :text="obj.title" />
        <div
          class="size-8 flex flex-col justify-center items-center cursor-pointer"
          @click.stop.prevent="showMore()"
        >
          <div class="size-4 iconify carbon--zoom-in text-surface-300"></div>
        </div>
      </div>
      <ProjectObjMulti
        v-if="obj.isSelectableMultiple"
        :obj="obj"
        :can-toggle="canToggle"
      />
      <ViewRequirements
        :requireds="obj.requireds"
        class="left text-surface-500 text-sm"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import ProjectObjMulti from '~/components/viewer/ProjectObjMulti.vue';
import RichText from '~/components/viewer/utils/RichText.vue';
import { useObject } from '~/composables/viewer/useObject';
import { useViewerStore } from '~/composables/viewer/useViewerStore';
import type { ProjectObj } from '~/lib/types/v1';

const $props = defineProps<{ obj: ProjectObj }>();

const { isEnabled, isSelected, canToggle, toggle } = useObject({
  obj: computed(() => $props.obj),
});

const viewerStore = useViewerStore();
const showMore = () => {
  viewerStore.showObjectDetails = { id: $props.obj.id, tab: 'details' };
};
</script>

<style scoped lang="scss">
.project-obj.obj-horizontal {
  background-color: var(--obj-bg-color);
  border: var(--obj-border);
  border-radius: var(--obj-border-radius);

  .obj-title {
    font-family: var(--obj-title-font) sans-serif;
    color: var(--obj-title-color);
  }

  &.selected {
    filter: var(--obj-details-selected-filter);
    background-color: var(--obj-selected-bg-color);
  }
  &.disabled {
    filter: var(--obj-details-disabled-filter);
    background-color: var(--obj-disabled-bg-color);
  }
}
</style>
