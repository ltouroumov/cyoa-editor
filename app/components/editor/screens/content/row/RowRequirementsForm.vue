<template>
  <div class="flex flex-col gap-2 grow">
    <IftaLabel v-if="isSwitch(row.requirements.allowedChoices)">
      <InputText
        :model-value="limitText(row.requirements.allowedChoices)"
        readonly
      />
      <label>Allowed Choices</label>
    </IftaLabel>
    <template v-else>
      <IftaLabel>
        <Select
          v-model="limitMode"
          :options="LimitModes"
          option-label="label"
          option-value="value"
        />
        <label>Allowed Choices</label>
      </IftaLabel>
      <IftaLabel v-if="limitMode === 'limited'">
        <InputNumber v-model="limit" :min="1" />
        <label>Limit</label>
      </IftaLabel>
    </template>
    <ObjectConditionField
      v-model="row.requirements.display"
      label="Display Condition"
      empty-text="Always Visible"
      :dialog-title="`Edit Requirements for ${row.name}`"
    />
    <ObjectConditionField
      v-model="row.requirements.choices"
      label="Choice Condition"
      empty-text="Always Enabled"
      :dialog-title="`Edit Requirements for ${row.name}`"
    />
  </div>
</template>

<script setup lang="ts">
import ObjectConditionField from '~/components/editor/screens/content/object/ObjectConditionField.vue';
import {
  type LimitMode,
  getLimitMode,
  limitForMode,
  limitText,
} from '~/lib/editor/rowLimit';
import type { RowObject } from '~/lib/types/v2/objects';
import { isSwitch } from '~/lib/types/v2/switch';

const row = defineModel<RowObject>({ required: true });

const LimitModes: { label: string; value: LimitMode }[] = [
  { label: 'Unlimited', value: 'unlimited' },
  { label: 'None', value: 'none' },
  { label: 'Limited', value: 'limited' },
];

const limitMode = computed({
  get: () =>
    // A switch is shown as text instead of through this control.
    getLimitMode(row.value.requirements.allowedChoices as number),
  set: (mode: LimitMode) => {
    row.value.requirements.allowedChoices = limitForMode(mode);
  },
});

const limit = computed({
  get: () => Number(row.value.requirements.allowedChoices),
  set: (value: number | null) => {
    row.value.requirements.allowedChoices = value ?? 1;
  },
});
</script>

<style scoped lang="scss"></style>
