<template>
  <div class="row-button">
    <Button
      :outlined="kind === 'variable' && !isOn"
      :aria-pressed="kind === 'variable' ? isOn : undefined"
      :disabled="disabled"
      :style="padding"
      @click="pressButton(row.id)"
    >
      <RichText tag="span" :text="row.buttonText" />
    </Button>
    <span v-if="applied" class="row-button-amount">{{ applied }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import RichText from '~/components/viewer/utils/RichText.vue';
import {
  useViewerProjectRefs,
  useViewerProjectStore,
} from '~/composables/viewer/useViewerProjectStore';
import { useWords } from '~/composables/viewer/useWords';
import type { ProjectRow } from '~/lib/types/v1';
import { buttonKind } from '~/lib/viewer/buttons/rules';
import { stripHtml } from '~/lib/viewer/text';

const $props = defineProps<{ row: ProjectRow }>();

const { pressButton, isButtonDisabled, getPointType } = useViewerProjectStore();
const { project, variables, amounts } = useViewerProjectRefs();
const { expand } = useWords();

const kind = computed(() => buttonKind($props.row));
const disabled = computed(() => isButtonDisabled($props.row.id));
const isOn = computed(() =>
  variables.value.includes($props.row.buttonId ?? ''),
);

// What a point button last added, such as "+4 Points"
const applied = computed(() => {
  const amount = amounts.value[$props.row.id];
  if (kind.value !== 'points' || amount === undefined) return null;
  const name = getPointType($props.row.pointTypeRandom ?? '')?.name ?? '';
  const sign = amount >= 0 ? '+' : '';
  return `${sign}${amount} ${stripHtml(expand.value(name))}`;
});

// Legacy: X pads top and bottom, Y the sides
const padding = computed(() => {
  const styling = $props.row.isPrivateStyling
    ? $props.row.styling
    : project.value?.data.styling;
  const x = Number(styling?.rowButtonXPadding);
  const y = Number(styling?.rowButtonYPadding);
  return {
    ...(x > 0 ? { paddingBlock: `${x}px` } : {}),
    ...(y > 0 ? { paddingInline: `${y}px` } : {}),
  };
});
</script>

<style scoped lang="scss">
.row-button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.25rem;
  margin-block: 0.5rem;
}
</style>
