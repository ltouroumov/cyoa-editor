<template>
  <Dialog
    v-model:visible="isBackpackVisible"
    :modal="true"
    :dismissable-mask="true"
    :draggable="false"
    :block-scroll="true"
    aria-label="Backpack"
    pt:root:class="!w-full !h-full !max-h-full !border-0 !bg-transparent !shadow-none"
    pt:mask:class="backdrop-blur-sm"
  >
    <template #container>
      <!-- The dialog covers the mask, so clicks around the panel land here -->
      <div
        class="grid justify-center grid-cols-[auto_minmax(0,1fr)_auto] md:grid-cols-[auto_minmax(0,var(--backpack-width,1fr))_auto] grid-rows-[auto_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] gap-2 p-2 md:p-4 w-full h-full"
        :style="{ '--backpack-width': panelWidth }"
        @mousedown.self="isBackpackVisible = false"
      >
        <BackpackActions
          class="col-start-1 row-start-1 self-start justify-self-start"
          :is-exporting="isExporting"
          :has-fixed-width="configuredWidth !== undefined"
          @mousedown.self="isBackpackVisible = false"
          @image="exportToImage()"
          @html="downloadHtml()"
          @markdown="downloadMarkdown()"
        />
        <div
          class="relative flex flex-col min-h-0 overflow-hidden rounded-xl bg-surface-900 col-start-1 col-span-3 row-start-2 md:col-start-2 md:col-span-1 md:row-start-1"
        >
          <BackpackExportStatus
            class="absolute top-2 left-2 z-10 max-w-[calc(100%-1rem)]"
            :progress="progress"
            :failed-images="failedImages"
            :error="exportError"
            @cancel="cancel()"
            @dismiss="clearExportMessages()"
          />
          <div class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
            <BackpackView
              class="min-h-full p-4"
              :vertical-score="false"
              :show-title="false"
              :display="display"
              :lock-backpack="lockBackpackObjects"
            />
          </div>
          <BackpackDrawer />
        </div>
        <Button
          class="col-start-3 row-start-1 self-start"
          aria-label="Close"
          autofocus
          icon="iconify carbon--close size-5"
          severity="secondary"
          :rounded="true"
          @click="isBackpackVisible = false"
        />
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import BackpackActions from '~/components/viewer/backpack/BackpackActions.vue';
import BackpackDrawer from '~/components/viewer/backpack/BackpackDrawer.vue';
import BackpackExportStatus from '~/components/viewer/backpack/BackpackExportStatus.vue';
import BackpackView from '~/components/viewer/backpack/BackpackView.vue';
import { useBackpackExport } from '~/composables/viewer/useBackpackExport';
import { useBackpackImageExport } from '~/composables/viewer/useBackpackImageExport';
import { useBackpackRender } from '~/composables/viewer/useBackpackRender';
import {
  useSettingRefs,
  useSettingStore,
} from '~/composables/viewer/useSettingStore';
import { useViewerProjectRefs } from '~/composables/viewer/useViewerProjectStore';
import { useViewerRefs } from '~/composables/viewer/useViewerStore';
import { backpackWidth } from '~/lib/viewer/style/backpackWidth';

const { resolveDisplaySettings } = useSettingStore();
const { isBackpackVisible } = useViewerRefs();
const {
  showDisabledAddonsInBackpack,
  hideImagesInBackpack,
  hideTextInBackpack,
  lockBackpackObjects,
  fullWidthBackpack,
} = useSettingRefs();
const { exportToHtml } = useBackpackRender();
const {
  exportToImage,
  cancel,
  progress,
  failedImages,
  error: exportError,
} = useBackpackImageExport();
const { downloadMarkdown } = useBackpackExport();

const { project } = useViewerProjectRefs();
const configuredWidth = computed(() =>
  backpackWidth(project.value?.data.styling),
);
const panelWidth = computed(() =>
  fullWidthBackpack.value ? undefined : configuredWidth.value,
);

const isDownloadingHtml = ref(false);
const isExporting = computed(
  () => isDownloadingHtml.value || progress.value !== null,
);
const downloadHtml = async () => {
  isDownloadingHtml.value = true;
  exportError.value = null;
  try {
    await exportToHtml();
  } catch (cause) {
    console.error(cause);
    exportError.value = cause instanceof Error ? cause.message : String(cause);
  } finally {
    isDownloadingHtml.value = false;
  }
};

const clearExportMessages = () => {
  failedImages.value = 0;
  exportError.value = null;
};

watch(isBackpackVisible, (visible) => {
  if (visible) return;
  cancel();
  clearExportMessages();
});

const display = computed(() => {
  const hideImages = hideImagesInBackpack.value;
  const hideText = hideTextInBackpack.value;
  return resolveDisplaySettings({
    hideObjectImages: hideImages,
    hideObjectText: hideText,
    hideDisabledAddons: !showDisabledAddonsInBackpack.value,
    hideAddonText: hideText,
  });
});
</script>
