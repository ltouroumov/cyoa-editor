<template>
  <div class="picture-button" @click.stop>
    <Button
      size="small"
      variant="outlined"
      :disabled="disabled"
      @click="open = true"
    >
      {{ pictures[obj.id] ? 'Change picture' : 'Add picture' }}
    </Button>
    <PictureDialog v-if="open" v-model:visible="open" :obj="obj" />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

import PictureDialog from '~/components/viewer/PictureDialog.vue';
import { useViewerProjectRefs } from '~/composables/viewer/useViewerProjectStore';
import type { ProjectObj } from '~/lib/types/v1';

defineProps<{ obj: ProjectObj; disabled?: boolean }>();

const { pictures } = useViewerProjectRefs();
const open = ref(false);
</script>

<style scoped lang="scss">
.picture-button {
  display: flex;
  justify-content: center;
  margin-block: 0.5rem;
}
</style>
