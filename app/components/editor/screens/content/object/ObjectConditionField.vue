<template>
  <IftaLabel>
    <label>{{ label }}</label>
    <div
      v-if="term"
      class="p-component p-inputtext flex flex-row gap-1 items-center"
    >
      <ConditionDisplayShort :term="term" />
      <IconButton
        severity="secondary"
        icon="iconify solar--pen-line-duotone"
        class="shrink-0"
        size="small"
        :aria-label="`Edit ${label}`"
        @click="doEdit()"
      />
    </div>
    <div
      v-else
      class="p-component p-inputtext flex flex-row gap-1 items-center"
    >
      <div class="text-muted-color grow">{{ emptyText }}</div>
      <IconButton
        severity="secondary"
        icon="iconify solar--add-circle-line-duotone"
        class="shrink-0"
        :aria-label="`Add ${label}`"
        @click="doEdit()"
      />
    </div>
  </IftaLabel>
</template>

<script setup lang="ts">
import type { DynamicDialogCloseOptions } from 'primevue/dynamicdialogoptions';
import { P, match } from 'ts-pattern';

import IconButton from '~/components/utils/IconButton.vue';
import type { ConditionTerm } from '~/lib/types/v2/condition';

const LazyEditConditionModal = defineAsyncComponent(
  () => import('~/components/editor/modals/EditConditionModal.vue'),
);
const $dialog = useDialog();

const term = defineModel<ConditionTerm | undefined>({ required: true });
const props = defineProps<{
  label: string;
  /** Shown when there is no condition. */
  emptyText: string;
  dialogTitle: string;
}>();

const doEdit = () => {
  $dialog.open(LazyEditConditionModal, {
    data: {
      term: term.value,
    },
    onClose: (
      options: DynamicDialogCloseOptions<
        { update: ConditionTerm } | { remove: true }
      >,
    ) => {
      match(options.data)
        .with({ update: P.select() }, (update: ConditionTerm) => {
          term.value = update;
        })
        .with({ remove: true }, () => {
          term.value = undefined;
        })
        .otherwise(() => {});
    },
    props: {
      header: props.dialogTitle,
      modal: true,
      draggable: false,
      position: 'top',
      style: { width: '60vw' },
    },
  });
};
</script>
