<template>
  <Dialog
    v-model:visible="visible"
    modal
    dismissable-mask
    header="Your picture"
    class="w-[30rem] max-w-[95vw]"
  >
    <div class="flex flex-col gap-3">
      <img
        v-if="preview"
        class="max-h-64 w-full object-contain"
        :src="preview"
        alt="Your picture"
      />

      <label class="flex flex-col gap-1">
        <span>Picture file</span>
        <input type="file" :accept="ACCEPTED_TYPES.join(',')" @change="pick" />
      </label>

      <form class="flex flex-row gap-1" @submit.prevent="useLink">
        <InputText
          v-model.trim="link"
          class="min-w-0 grow"
          placeholder="https://… link to a picture"
          aria-label="Picture link"
        />
        <Button type="submit" variant="outlined" :disabled="!isUrl(link)">
          Use link
        </Button>
      </form>

      <Message v-if="error" severity="error">{{ error }}</Message>

      <Button
        v-if="pictures[obj.id]"
        severity="secondary"
        variant="outlined"
        @click="remove"
      >
        Remove
      </Button>
    </div>
  </Dialog>
</template>

<script setup lang="ts">
import { computedAsync } from '@vueuse/core';
import { ref } from 'vue';

import { useImageCache } from '~/composables/viewer/useImageCache';
import {
  useViewerProjectRefs,
  useViewerProjectStore,
} from '~/composables/viewer/useViewerProjectStore';
import { isUrl } from '~/lib/shared/url';
import type { ProjectObj } from '~/lib/types/v1';
import { readPictureFile } from '~/lib/viewer/pictures/readFile';
import { ACCEPTED_TYPES } from '~/lib/viewer/pictures/shrink';
import { displayedImage } from '~/lib/viewer/pictures/values';

const $props = defineProps<{ obj: ProjectObj }>();
const visible = defineModel<boolean>('visible', { required: true });

const { setPicture, removePicture } = useViewerProjectStore();
const { pictures } = useViewerProjectRefs();
const { loadImageSrc } = useImageCache();

const link = ref('');
const error = ref('');

// Through the image loader, so that hidden remote images stay hidden here too
const preview = computedAsync(async () => {
  const picture = pictures.value[$props.obj.id];
  return picture
    ? await loadImageSrc(displayedImage($props.obj, picture))
    : null;
}, null);

const use = (picture: string) => {
  if (setPicture($props.obj.id, picture)) visible.value = false;
  else error.value = 'This picture cannot be used here.';
};

const useLink = () => {
  if (isUrl(link.value)) use(link.value);
};

const pick = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  // So that picking the same file again is seen
  input.value = '';
  if (!file) return;

  error.value = '';
  try {
    use(await readPictureFile(file));
  } catch (e) {
    console.error('Failed to read picture:', e);
    error.value = 'This file could not be read as a picture.';
  }
};

const remove = () => {
  removePicture($props.obj.id);
  visible.value = false;
};
</script>
