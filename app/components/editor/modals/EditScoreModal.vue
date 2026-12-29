<template>
  <div class="flex flex-col gap-2">
    <template v-if="isNotNil(score)">
      <div
        v-for="(entry, index) in scoreLines(score)"
        :key="entry.key"
        class="flex flex-col gap-2"
        :class="{ 'border-t border-surface-700 pt-2': index > 0 }"
      >
        <div v-if="entry.when" class="flex flex-row">
          <span class="italic shrink-0">When:&nbsp;</span>
          <ConditionDisplayShort :term="entry.when" class="grow" />
        </div>
        <div v-else-if="isSwitch(score.line)" class="italic">Otherwise</div>
        <IftaLabel>
          <Select
            :model-value="entry.line.scoreId"
            :options="scores"
            option-label="label"
            option-value="value"
            fluid
            @update:model-value="updateLine(entry, { scoreId: $event })"
          />
          <label>Score</label>
        </IftaLabel>
        <IftaLabel>
          <Select
            :model-value="entry.line.type"
            :options="ScoreTypes"
            option-label="label"
            option-value="value"
            fluid
            @update:model-value="updateLine(entry, { type: $event })"
          />
          <label>Type</label>
        </IftaLabel>
        <IftaLabel>
          <InputNumber
            :model-value="entry.line.value"
            fluid
            @update:model-value="updateLine(entry, { value: $event ?? 0 })"
          />
          <label>Value</label>
        </IftaLabel>
      </div>

      <EditCondition
        v-if="canEditActiveWhen(score)"
        :condition="getActiveWhen(score)"
        title="Active When"
        :compact="true"
        @update="updateActiveWhen($event)"
      />

      <div class="flex flex-row justify-end gap-2">
        <Button severity="secondary" @click="close(undefined)">Cancel</Button>
        <Button @click="close({ update: score })">Save</Button>
      </div>
    </template>
    <Skeleton v-else height="30rem" />
  </div>
</template>

<script setup lang="ts">
import { isNil, isNotNil } from 'ramda';

import { useModalClient } from '~/composables/editor/useModalClient';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { ScoreTypes } from '~/lib/editor/const';
import {
  type LineEntry,
  canEditActiveWhen,
  getActiveWhen,
  scoreLines,
  setActiveWhen,
  setScoreLine,
} from '~/lib/editor/scoreLine';
import type { ConditionTerm } from '~/lib/types/v2/condition';
import type {
  ObjectScore,
  ProjectScore,
  ScoreLine,
} from '~/lib/types/v2/score';
import { isSwitch } from '~/lib/types/v2/switch';

const projectStore = useProjectStore();

type DialogInput = { score: ObjectScore };
type DialogResult = { update: ObjectScore };
const { data: score, close } = useModalClient<
  DialogInput,
  ObjectScore,
  DialogResult
>((input: DialogInput) => input.score);

function getScoreName(scoreId: string) {
  return projectStore.scores.get(scoreId)?.title ?? 'Unknown';
}

const scores = computed(() => {
  return Array.from(projectStore.scores.values()).map(
    (score: ProjectScore) => ({
      label: score.title,
      value: score.id,
    }),
  );
});

const updateLine = (entry: LineEntry, change: Partial<ScoreLine>) => {
  if (isNil(score.value)) return;
  score.value = setScoreLine(score.value, entry.key, {
    ...entry.line,
    ...change,
  });
};

const updateActiveWhen = (newCondition: ConditionTerm | undefined) => {
  if (isNil(score.value)) return;
  score.value = setActiveWhen(score.value, newCondition);
};
</script>

<style scoped lang="scss"></style>
