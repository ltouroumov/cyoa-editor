<template>
  <Button
    v-if="$pwa?.needRefresh"
    variant="text"
    severity="primary"
    icon="iconify solar--refresh-circle-bold-duotone"
    title="Update available"
    aria-label="Update available"
    @click="requestUpdate($event)"
  />
</template>

<script setup lang="ts">
import { useConfirm } from 'primevue/useconfirm';

import { useViewerProjectRefs } from '~/composables/viewer/useViewerProjectStore';
import { type UpdateEnv, applyUpdate } from '~/lib/viewer/appUpdate';

const { $pwa } = useNuxtApp();
const { buildModified } = useViewerProjectRefs();
const $confirm = useConfirm();

const env: UpdateEnv = {
  getWaitingWorker: async () =>
    (await navigator.serviceWorker.getRegistration())?.waiting,
  skipWaiting: async () => $pwa?.updateServiceWorker(),
  reload: () => window.location.reload(),
};

const requestUpdate = ($event: MouseEvent) => {
  if (!buildModified.value) {
    return applyUpdate(env, { discardUnsaved: false });
  }
  $confirm.require({
    target: $event.currentTarget as HTMLElement,
    message: 'Updating reloads the page and your unsaved changes will be lost.',
    icon: 'pi pi-exclamation-triangle',
    group: 'popup',
    rejectProps: {
      label: 'Cancel',
      severity: 'secondary',
      outlined: true,
    },
    acceptProps: {
      label: 'Update',
    },
    accept: () => applyUpdate(env, { discardUnsaved: true }),
  });
};
</script>
