<template>
  <div :style="{ width: width }" class="rounded overflow-hidden">
    <Image :src="media.data" />
  </div>
</template>

<script setup lang="ts">
import { useProjectStore } from '~/composables/project/useProjectStore';
import type { ProjectImage } from '~/lib/types/v2/media';

const projectStore = useProjectStore();
const props = defineProps<{
  mediaId: string;
  width?: string;
}>();

const media = computed((): ProjectImage => {
  return projectStore.media.images[props.mediaId];
});
</script>

<style scoped lang="scss"></style>
