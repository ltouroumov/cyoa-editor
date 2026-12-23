<template>
  <div ref="wrapper" class="image-wrapper">
    <img
      v-if="isNotNil(imageSrc)"
      ref="image"
      class="image"
      :decoding="alwaysEnable ? `sync` : `auto`"
      :loading="alwaysEnable ? `eager` : `lazy`"
      :src="imageSrc"
      :alt="element.title"
      :title="element.imageSourceTooltip || undefined"
    />
  </div>
</template>

<script setup lang="ts">
import { isNil, isNotNil } from 'ramda';

import type { HasImage } from '~/composables/project/types/v1';
import { useImageCache } from '~/composables/viewer/cache/useImageCache';

const { loadImageSrc } = useImageCache();
const $props = defineProps<{
  element: HasImage & { title?: string };
  alwaysEnable?: boolean;
}>();

const isVisible = ref<boolean>(false);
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

watch([isVisible, () => $props.element], ([isVisible0, newValue]) => {
  if (isVisible0) {
    loadImageSrc(newValue).then((src) => {
      imageSrc.value = src;
    });
  }
});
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
