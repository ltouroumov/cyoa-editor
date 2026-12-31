<template>
  <Message severity="warn" :closable="false" :pt="{ text: 'grow' }">
    <div class="flex flex-row items-center justify-between gap-4">
      <span v-if="session.asking">
        Asking the other tab to save and hand over…
      </span>
      <span v-else>
        <strong>Read-only.</strong>
        This project is being edited in another tab. Updated
        {{ format(editorStore.project!.updatedAt, 'HH:mm') }}.
      </span>
      <Button
        class="shrink-0"
        size="small"
        label="Take over editing"
        :disabled="session.asking"
        @click="takeOver()"
      />
    </div>
  </Message>
</template>

<script setup lang="ts">
import { format } from 'date-fns';

import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectSession } from '~/composables/editor/useProjectSession';

const editorStore = useEditorStore();
const session = useProjectSession();
const $confirm = useConfirm();
const $toast = useToast();

// The banner goes away once this tab writes, or the project is closed.
let isGone = false;
let isOffering = false;
onBeforeUnmount(() => {
  isGone = true;
  if (isOffering) $confirm.close();
});

async function takeOver() {
  const result = await session.takeOver();
  if (isGone) return;
  if (result === 'failed') {
    $toast.add({
      severity: 'error',
      summary: 'The other tab could not save, so it is still editing.',
      life: 10000,
    });
  } else if (result === 'no-answer') {
    offerToForce();
  }
}

function offerToForce() {
  isOffering = true;
  // PrimeVue calls `onHide` only when neither button closed the dialog.
  const settled = () => {
    isOffering = false;
  };
  $confirm.require({
    group: 'modal',
    icon: 'pi pi-exclamation-triangle',
    header: 'The other tab is not responding',
    message: 'You can take over anyway. Changes it has not saved will be lost.',
    rejectProps: {
      label: 'Cancel',
      severity: 'secondary',
      outlined: true,
    },
    acceptProps: {
      label: 'Take over anyway',
      severity: 'danger',
    },
    // It opens on its own: a stray key press must not discard anything.
    defaultFocus: 'reject',
    accept: () => {
      settled();
      // A failure means that another tab writes now: it can be asked again.
      void session.takeOver(true);
    },
    reject: settled,
    onHide: settled,
  });
}
</script>

<style scoped lang="scss"></style>
