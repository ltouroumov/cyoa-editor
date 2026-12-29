<template>
  <div class="flex flex-col gap-2 border border-surface-700 rounded p-2">
    <div class="text-md text-primary font-bold">Scores</div>
    <div class="flex flex-col gap-2 grow">
      <div
        v-for="(score, index) in component.scores"
        :key="score.id"
        class="flex flex-col"
        :class="{ 'border-t border-surface-700 pt-2': index > 0 }"
      >
        <div class="flex flex-row items-center">
          <div class="flex flex-col gap-1 grow">
            <div
              v-for="entry in scoreLines(score)"
              :key="entry.key"
              class="flex flex-row gap-1"
            >
              <span class="font-bold">
                {{ getScoreTypeLabel(entry.line.type) }}
              </span>
              <span>{{ entry.line.value }}</span>
              <span>{{ getScoreName(entry.line.scoreId) }}</span>
              <template v-if="entry.when">
                <span class="italic shrink-0">when</span>
                <ConditionDisplayShort :term="entry.when" class="grow" />
              </template>
              <span v-else-if="isSwitch(score.line)" class="italic">
                otherwise
              </span>
            </div>
          </div>
          <div class="flex flex-row gap-1 items-center">
            <div class="flex flex-row gap-1 items-center">
              <span v-if="isSwitch(score.line)">*</span>
              <span v-if="score.hidden" class="text-surface-500">Hidden</span>
              <ButtonGroup>
                <IconButton
                  outlined
                  icon="iconify solar--arrow-up-line-duotone"
                  size="small"
                  severity="secondary"
                  @click="moveScore(score.id, 'up')"
                />
                <IconButton
                  outlined
                  icon="iconify solar--arrow-down-line-duotone"
                  size="small"
                  severity="secondary"
                  @click="moveScore(score.id, 'down')"
                />
              </ButtonGroup>

              <IconButton
                outlined
                severity="secondary"
                icon="iconify solar--pen-line-duotone"
                @click="editScore(score.id)"
              />
              <IconButton
                outlined
                severity="danger"
                icon="iconify solar--trash-bin-trash-line-duotone"
                @click="removeScore(score.id, $event)"
              />
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="flex flex-row border-t border-surface-700 pt-2">
      <div class="grow"></div>
      <div>
        <IconButton
          severity="secondary"
          icon="iconify solar--add-circle-line-duotone"
          @click="addScore()"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { DynamicDialogCloseOptions } from 'primevue/dynamicdialogoptions';
import {
  append,
  assoc,
  clone,
  find,
  findIndex,
  isNil,
  reject,
  swap,
  update,
} from 'ramda';

import IconButton from '~/components/utils/IconButton.vue';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { ScoreTypes } from '~/lib/editor/const';
import { scoreLines } from '~/lib/editor/scoreLine';
import { createId } from '~/lib/types/v2/id';
import type { ChoiceObject } from '~/lib/types/v2/objects';
import {
  ComponentType,
  type ScoresComponent,
} from '~/lib/types/v2/objects/components/choice';
import { type ObjectScore, ScoreType } from '~/lib/types/v2/score';
import { isSwitch } from '~/lib/types/v2/switch';

const LazyEditScoreModal = defineAsyncComponent(
  () => import('~/components/editor/modals/EditScoreModal.vue'),
);

const $confirm = useConfirm();
const $dialog = useDialog();

const projectStore = useProjectStore();

const choice = defineModel<ChoiceObject>({ required: true });
const component = computed((): ScoresComponent => {
  return choice.value.components[ComponentType.Scores]!;
});

function getScoreTypeLabel(type: ScoreType): string {
  return find((ct) => ct.value === type, ScoreTypes)?.label ?? 'Unknown';
}

function getScoreName(scoreId: string) {
  return projectStore.scores.get(scoreId)?.title ?? 'Unknown';
}

const editScore = (id: string) => {
  const condIdx = findIndex((cond) => cond.id === id, component.value.scores);
  if (condIdx === -1) return;

  $dialog.open(LazyEditScoreModal, {
    data: {
      score: clone(component.value.scores[condIdx]),
    },
    onClose: (options: DynamicDialogCloseOptions<{ update: ObjectScore }>) => {
      if (isNil(options.data)) return;

      component.value.scores = update(
        condIdx,
        options.data.update,
        component.value.scores,
      );
    },
    props: {
      header: `Edit Requirement for ${choice.value.name}`,
      modal: true,
      draggable: false,
      position: 'top',
      style: { width: '60vw' },
    },
  });
};

const DefaultScore: Omit<ObjectScore, 'id'> = {
  line: { scoreId: '', type: ScoreType.Cost, value: 0 },
};

const addScore = () => {
  $dialog.open(LazyEditScoreModal, {
    data: {
      score: clone(assoc('id', createId(), DefaultScore)),
    },
    onClose: (options: DynamicDialogCloseOptions<{ update: ObjectScore }>) => {
      if (isNil(options.data)) return;

      component.value.scores = append(
        options.data.update,
        component.value.scores,
      );
    },
    props: {
      header: `Edit Requirement for ${choice.value.name}`,
      modal: true,
      draggable: false,
      position: 'top',
      style: { width: '60vw' },
    },
  });
};

const removeScore = (id: string, $event: any) => {
  $confirm.require({
    group: 'popup',
    target: $event.currentTarget,
    icon: 'pi pi-exclamation-triangle',
    header: 'Remove Requirement',
    message: 'Are you sure?',
    rejectProps: {
      label: 'Cancel',
      severity: 'secondary',
      outlined: true,
    },
    acceptProps: {
      label: 'Delete',
    },
    accept: () => {
      component.value.scores = reject(
        (cond) => cond.id === id,
        component.value.scores,
      );
    },
  });
};

const moveScore = (id: string, direction: 'up' | 'down') => {
  const scoreIdx = findIndex(
    (score) => score.id === id,
    component.value.scores,
  );

  if (scoreIdx === -1) return;

  const destIdx = direction === 'up' ? scoreIdx - 1 : scoreIdx + 1;

  if (destIdx < 0 || destIdx >= component.value.scores.length) return;

  component.value.scores = swap(scoreIdx, destIdx, component.value.scores);
};
</script>

<style scoped lang="scss"></style>
