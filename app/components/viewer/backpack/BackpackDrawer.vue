<template>
  <div
    class="shrink-0 flex flex-col max-h-[50%] bg-surface-900 text-surface-0 border-t border-surface-700"
  >
    <button
      type="button"
      class="flex items-center gap-2 w-full px-4 py-2 font-bold cursor-pointer"
      :aria-expanded="isOpen"
      @click="isOpen = !isOpen"
    >
      <span
        class="iconify size-4"
        :class="isOpen ? 'carbon--chevron-down' : 'carbon--chevron-up'"
      ></span>
      Save / Load
    </button>
    <!-- Hidden rather than removed, so a typed code survives folding -->
    <div v-show="isOpen" class="min-h-0 overflow-y-auto p-4 pt-2">
      <div class="flex lg:flex-row flex-col gap-2 justify-stretch">
        <div class="flex flex-col gap-2 grow basis-0">
          <ImportCode class="grow basis-0" />
          <div class="my-1 border-t border-surface-700"></div>
          <ExportCode class="grow basis-0" />
        </div>
        <div class="lg:mx-1 lg:border-l my-1 border-t border-surface-700"></div>
        <ExportText class="grow basis-0" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import ExportCode from '~/components/viewer/backpack/ExportCode.vue';
import ExportText from '~/components/viewer/backpack/ExportText.vue';
import ImportCode from '~/components/viewer/backpack/ImportCode.vue';

const isOpen = ref(false);
</script>
