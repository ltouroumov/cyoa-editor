<template>
  <div ref="wrapper" class="image-wrapper">
    <img
      v-if="isNotNil(imageSrc)"
      ref="image"
      class="image"
      :decoding="alwaysEnable ? `sync` : `auto`"
      :loading="alwaysEnable ? `eager` : `lazy`"
      :src="imageSrc"
      :alt="stripHtml(expand(element.title ?? ''))"
      :title="element.imageSourceTooltip || undefined"
    />
  </div>
</template>

<script setup lang="ts">
import { isNil, isNotNil } from 'ramda';

import { ImageSourceKey } from '~/composables/viewer/backpackImageSource';
import { useImageCache } from '~/composables/viewer/useImageCache';
import { useWords } from '~/composables/viewer/useWords';
import type { HasImage } from '~/lib/types/v1';
import { stripHtml } from '~/lib/viewer/text';

const { loadImageSrc } = useImageCache();
// Only an export provides a source
const exportSource = inject(ImageSourceKey, null);
const imageSource = exportSource ?? loadImageSrc;
const { expand } = useWords();
const $props = defineProps<{
  element: HasImage & { title?: string };
  alwaysEnable?: boolean;
}>();

// An export draws off screen, where nothing is ever scrolled into view
const isVisible = ref<boolean>(exportSource !== null);
const imageSrc = ref<string | null>(null);

const wrapper = ref<HTMLDivElement>();
const handleObserver: IntersectionObserverCallback = (entries) => {
  entries.forEach((entry) => {
    if (
      entry.isIntersecting &&
      entry.target === wrapper.value &&
      isNil(imageSrc.value)
    ) {
      isVisible.value = true;
    }
  });
};
let observer: IntersectionObserver;

onMounted(() => {
  observer = new IntersectionObserver(handleObserver, {
    root: null,
    rootMargin: '10px',
  });
  observer.observe(wrapper.value!);
});
onUnmounted(() => {
  observer.disconnect();
});

watch(
  [isVisible, () => $props.element],
  ([isVisible0, newValue]) => {
    if (isVisible0) {
      imageSource(newValue).then((src) => {
        imageSrc.value = src;
      });
    }
  },
  { immediate: true },
);
</script>

<style scoped lang="scss">
.image-wrapper {
  width: 100%;
  height: 100%;
}

.image {
  width: 100%;
  object-fit: contain;
}
</style>
