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
import type { TakeOverResult } from '~/lib/editor/projectRole';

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

const FAILURES: Partial<Record<TakeOverResult, string>> = {
  refused: 'The other tab could not save, so it is still editing.',
  superseded: 'Another tab got there first. You can ask it to hand over.',
  failed: 'Could not take over editing. Try again.',
};

async function takeOver(force = false) {
  const result = await session.takeOver(force);
  if (isGone) return;
  if (result === 'no-answer') return offerToForce();
  const summary = FAILURES[result];
  if (summary) $toast.add({ severity: 'error', summary, life: 10000 });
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
      void takeOver(true);
    },
    reject: settled,
    onHide: settled,
  });
}
</script>

<style scoped lang="scss"></style>
