<template>
  <Button v-if="project" variant="outlined" class="w-full" @click="download">
    Download project (.json)
  </Button>
</template>

<script setup lang="ts">
import { useViewerProjectRefs } from '~/composables/viewer/useViewerProjectStore';
import { downloadBlob } from '~/lib/shared/download';
import {
  projectDownloadName,
  serializeProject,
} from '~/lib/viewer/projectDownload';

const { project } = useViewerProjectRefs();

function download() {
  if (!project.value) return;
  const blob = new Blob([serializeProject(project.value)], {
    type: 'application/json',
  });
  downloadBlob(blob, projectDownloadName(project.value));
}
</script>
