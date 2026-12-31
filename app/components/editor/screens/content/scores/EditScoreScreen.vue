<template>
  <ReadOnlyArea>
    <Fluid>
      <div class="flex flex-col gap-2 justify-stretch">
        <div class="flex flex-row gap-2">
          <IftaLabel class="grow">
            <InputText v-model.lazy="score.title" />
            <label>Name</label>
          </IftaLabel>
          <IftaLabel>
            <InputText v-model="score.id" disabled />
            <label>ID</label>
          </IftaLabel>
        </div>
        <div class="flex flex-col gap-2">
          <IftaLabel>
            <InputText
              v-if="isSwitch(score.defaultValue)"
              :model-value="defaultValueText(score.defaultValue)"
              readonly
            />
            <InputNumber
              v-else
              :model-value="score.defaultValue"
              @update:model-value="score.defaultValue = $event ?? 0"
            />
            <label>Value</label>
          </IftaLabel>
          <IftaLabel>
            <InputText v-model="score.unit" />
            <label>Unit</label>
          </IftaLabel>
          <IftaLabel>
            <label>Display Condition</label>
            <div
              v-if="score.activeWhen"
              class="p-component p-inputtext flex flex-row gap-1 items-center"
            >
              <ConditionDisplayShort :term="score.activeWhen" />
              <IconButton
                severity="secondary"
                icon="iconify solar--pen-line-duotone"
                class="shrink-0"
                size="small"
                @click="doEditDisplayRequirements()"
              />
            </div>
            <div
              v-else
              class="p-component p-inputtext flex flex-row gap-1 items-center"
            >
              <div class="text-secondary grow">Always Visible</div>
              <IconButton
                severity="secondary"
                icon="iconify solar--add-circle-line-duotone"
                class="shrink-0"
                @click="doEditDisplayRequirements()"
              />
            </div>
          </IftaLabel>
        </div>
      </div>
    </Fluid>
  </ReadOnlyArea>
</template>

<script setup lang="ts">
import type { DynamicDialogCloseOptions } from 'primevue/dynamicdialogoptions';
import { P, match } from 'ts-pattern';

import ReadOnlyArea from '~/components/editor/utils/ReadOnlyArea.vue';
import { useDraftScore } from '~/composables/editor/draft/useDraftScore';
import { defaultValueText } from '~/lib/editor/scoreLine';
import type { ConditionTerm } from '~/lib/types/v2/condition';
import { isSwitch } from '~/lib/types/v2/switch';

const LazyEditConditionModal = defineAsyncComponent(
  () => import('~/components/editor/modals/EditConditionModal.vue'),
);
const $dialog = useDialog();

const props = defineProps<{ scoreId: string }>();

const score = useDraftScore(() => props.scoreId);

const doEditDisplayRequirements = () => {
  $dialog.open(LazyEditConditionModal, {
    data: {
      term: score.value.activeWhen,
    },
    onClose: (
      options: DynamicDialogCloseOptions<
        { update: ConditionTerm } | { remove: true }
      >,
    ) => {
      match(options.data)
        .with({ update: P.select() }, (term: ConditionTerm) => {
          score.value.activeWhen = term;
        })
        .with({ remove: true }, () => {
          score.value.activeWhen = undefined;
        })
        .otherwise(() => {});
    },
    props: {
      header: `Edit Requirements for ${score.value.title}`,
      modal: true,
      draggable: false,
      position: 'top',
      style: { width: '60vw' },
    },
  });
};
</script>

<style scoped lang="scss"></style>
