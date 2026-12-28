<template>
  <div class="flex flex-row md:flex-col gap-2">
    <Button
      v-tooltip.bottom="'Download Image'"
      aria-label="Download Image"
      icon="iconify carbon--image size-5"
      severity="secondary"
      :rounded="true"
      :disabled="isExporting"
      @click="$emit('image')"
    />
    <Button
      v-tooltip.bottom="'Download HTML'"
      aria-label="Download HTML"
      icon="iconify carbon--html size-5"
      severity="secondary"
      :rounded="true"
      :disabled="isExporting"
      @click="$emit('html')"
    />
    <Button
      v-tooltip.bottom="'Download Markdown'"
      aria-label="Download Markdown"
      icon="iconify carbon--markdown size-5"
      severity="secondary"
      :rounded="true"
      @click="$emit('markdown')"
    />
    <!-- Narrow screens are full width anyway -->
    <Button
      v-if="hasFixedWidth"
      v-tooltip.bottom="widthLabel"
      class="!hidden md:!inline-flex"
      :aria-label="widthLabel"
      :icon="
        fullWidthBackpack
          ? 'iconify carbon--minimize size-5'
          : 'iconify carbon--maximize size-5'
      "
      severity="secondary"
      :rounded="true"
      @click="fullWidthBackpack = !fullWidthBackpack"
    />
    <Button
      v-tooltip.bottom="'Settings'"
      aria-label="Settings"
      icon="iconify carbon--settings size-5"
      severity="secondary"
      :rounded="true"
      @click="toggleSettings"
    />
    <Popover ref="settingsPopover">
      <div class="flex flex-col gap-2">
        <div class="flex flex-row items-center gap-1">
          <ToggleSwitch
            v-model="lockBackpackObjects"
            input-id="packRowDisabledSwitch"
          />
          <label class="form-check-label" for="packRowDisabledSwitch">
            Lock Objects in the Backpack
          </label>
        </div>
        <div class="flex flex-row items-center gap-1">
          <ToggleSwitch
            v-model="showDisabledAddonsInBackpack"
            input-id="showDisabledAddonsInBackpack"
          />
          <label class="form-check-label" for="showDisabledAddonsInBackpack">
            Show Disabled Addons in the Backpack
          </label>
        </div>
        <div class="flex flex-row items-center gap-1">
          <ToggleSwitch
            v-model="hideImagesInBackpack"
            input-id="hideImagesInBackpack"
          />
          <label class="form-check-label" for="hideImagesInBackpack">
            Hide Images in the Backpack
          </label>
        </div>
        <div class="flex flex-row items-center gap-1">
          <ToggleSwitch
            v-model="hideTextInBackpack"
            input-id="hideTextInBackpack"
          />
          <label class="form-check-label" for="hideTextInBackpack">
            Hide Text in the Backpack
          </label>
        </div>
      </div>
    </Popover>
  </div>
</template>

<script setup lang="ts">
import { useSettingRefs } from '~/composables/viewer/useSettingStore';

defineProps<{
  isExporting: boolean;
  /** Whether the project sets a backpack width to toggle away from. */
  hasFixedWidth: boolean;
}>();
defineEmits<{
  (e: 'image' | 'html' | 'markdown'): void;
}>();

const {
  showDisabledAddonsInBackpack,
  hideImagesInBackpack,
  hideTextInBackpack,
  lockBackpackObjects,
  fullWidthBackpack,
} = useSettingRefs();
const widthLabel = computed(() =>
  fullWidthBackpack.value ? 'Project Width' : 'Full Width',
);

const settingsPopover = ref();
const toggleSettings = (event: Event) => {
  settingsPopover.value.toggle(event);
};
</script>
