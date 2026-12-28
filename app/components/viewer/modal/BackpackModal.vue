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
        class="grid grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[auto_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)] gap-2 p-2 md:p-4 w-full h-full"
        @mousedown.self="isBackpackVisible = false"
      >
        <BackpackActions
          class="col-start-1 row-start-1 self-start justify-self-start"
          :is-exporting="isExporting"
          @image="exportToImage()"
          @html="downloadHtml()"
          @markdown="downloadMarkdown()"
        />
        <div
          class="relative flex flex-col min-h-0 overflow-hidden rounded-xl bg-surface-900 col-start-1 col-span-3 row-start-2 md:col-start-2 md:col-span-1 md:row-start-1"
        >
          <BackpackExportStatus
            class="absolute top-2 inset-x-2 z-10"
            :progress="progress"
            :failed-images="failedImages"
            :error="exportError"
            @cancel="cancel()"
          />
          <div class="flex-1 min-h-0 overflow-y-auto overflow-x-hidden">
            <BackpackView
              class="min-h-full p-4"
              :vertical-score="false"
              :show-title="false"
              :display="display"
              :lock-backpack="lockBackpackObjects"
            />
            <div class="flex lg:flex-row flex-col gap-2 justify-stretch p-4">
              <div class="flex flex-col gap-2 grow basis-0">
                <ImportCode class="grow basis-0" />
                <div class="my-1 border-t border-surface-700"></div>
                <ExportCode class="grow basis-0" />
              </div>
              <div
                class="lg:mx-1 lg:border-l my-1 border-t border-surface-700"
              ></div>
              <ExportText class="grow basis-0" />
            </div>
          </div>
        </div>
        <Button
          class="col-start-3 row-start-1 self-start"
          aria-label="Close"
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
import BackpackExportStatus from '~/components/viewer/backpack/BackpackExportStatus.vue';
import BackpackView from '~/components/viewer/backpack/BackpackView.vue';
import ExportCode from '~/components/viewer/backpack/ExportCode.vue';
import ImportCode from '~/components/viewer/backpack/ImportCode.vue';
import { useBackpackExport } from '~/composables/viewer/useBackpackExport';
import { useBackpackImageExport } from '~/composables/viewer/useBackpackImageExport';
import { useBackpackRender } from '~/composables/viewer/useBackpackRender';
import {
  useSettingRefs,
  useSettingStore,
} from '~/composables/viewer/useSettingStore';
import { useViewerRefs } from '~/composables/viewer/useViewerStore';

const { resolveDisplaySettings } = useSettingStore();
const { isBackpackVisible } = useViewerRefs();
const {
  showDisabledAddonsInBackpack,
  hideImagesInBackpack,
  hideTextInBackpack,
  lockBackpackObjects,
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

watch(isBackpackVisible, (visible) => {
  if (!visible) cancel();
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
