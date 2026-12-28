<template>
  <div id="backpack" class="project export-container" data-bs-theme="dark">
    <BackpackView
      :vertical-score="false"
      :show-title="true"
      :lock-backpack="true"
      :display="display"
    />

    <div v-if="isNotEmpty(buildNotes)">
      <hr />
      <NotesView :compact="true" :editable="false" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { isNotEmpty } from 'ramda';

import BackpackView from '~/components/viewer/backpack/BackpackView.vue';
import NotesView from '~/components/viewer/notes/NotesView.vue';
import {
  type ImageSourceFn,
  ImageSourceKey,
} from '~/composables/viewer/backpackImageSource';
import { useBuildNotes } from '~/composables/viewer/useBuildNotes';
import {
  useSettingRefs,
  useSettingStore,
} from '~/composables/viewer/useSettingStore';

const $props = defineProps<{ imageSource: ImageSourceFn }>();
provide(ImageSourceKey, $props.imageSource);

const { buildNotes } = useBuildNotes();
const { resolveDisplaySettings } = useSettingStore();
const {
  hideTextInBackpack,
  hideImagesInBackpack,
  showDisabledAddonsInBackpack,
} = useSettingRefs();

const display = computed(() => {
  const hideImages = hideImagesInBackpack.value;
  const hideText = hideTextInBackpack.value;
  return resolveDisplaySettings({
    hideObjectImages: hideImages,
    hideObjectText: hideText,
    hideObjectRequirementMore: true,
    hideObjectRequirementStatus: true,
    hideDisabledAddons: !showDisabledAddonsInBackpack.value,
    hideAddonText: hideText,
  });
});
</script>

<style scoped lang="scss">
.export-container {
  padding: 1rem;
  max-width: 2000px;
}
</style>
