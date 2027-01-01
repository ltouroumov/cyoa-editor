<template>
  <div class="flex flex-col gap-2 grow">
    <div class="flex flex-col gap-2">
      <div
        v-for="(style, idx) in objectStyles"
        :key="style.id"
        class="flex flex-row gap-2 items-center"
      >
        <InputGroup>
          <InputGroupAddon>
            <IconButton
              severity="secondary"
              variant="text"
              icon="iconify solar--arrow-up-linear"
              class="shrink-0 h-full"
              :disabled="idx === 0"
              @click="doMoveUp(style.id)"
            />
          </InputGroupAddon>
          <InputGroupAddon>
            <IconButton
              severity="secondary"
              variant="text"
              icon="iconify solar--arrow-down-linear"
              class="shrink-0 h-full"
              :disabled="idx === objectStyles.length - 1"
              @click="doMoveDown(style.id)"
            />
          </InputGroupAddon>
          <div
            class="flex flex-row gap-1 grow p-component p-inputtext overflow-x-clip"
          >
            <div class="w-max">{{ style.name }}</div>
            <div class="w-max text-slate-500 font-mono">
              [id: {{ style.id }}]
            </div>
          </div>
          <InputGroupAddon>
            <IconButton
              severity="secondary"
              variant="text"
              icon="iconify solar--trash-bin-minimalistic-linear"
              class="shrink-0 h-full"
              @click="doRemoveStyle(style.id)"
            />
          </InputGroupAddon>
        </InputGroup>
      </div>
    </div>
    <div class="flex flex-row gap-1 items-center">
      <InputGroup>
        <Select
          v-model="addStyleId"
          option-label="name"
          option-value="id"
          :options="StylesList"
        />
        <InputGroupAddon>
          <IconButton
            severity="secondary"
            variant="text"
            icon="iconify solar--add-circle-linear"
            class="shrink-0 h-full"
            @click="doAddStyle()"
          />
        </InputGroupAddon>
      </InputGroup>
    </div>
  </div>
</template>

<script setup lang="ts">
import { append, equals, indexOf, reject, swap, uniq } from 'ramda';

import { useProjectStore } from '~/composables/editor/useProjectStore';
import type { StyleTarget } from '~/lib/types/v2/styles';

const projectStore = useProjectStore();
const styles = defineModel<string[]>();
const props = defineProps<{
  target: StyleTarget;
}>();

const objectStyles = computed(() => {
  return (styles.value ?? []).map((styleId) => {
    return projectStore.styles.rules[styleId];
  });
});
const addStyleId = ref();

const StylesList = computed(() => {
  return Object.values(projectStore.styles.rules).filter(
    (style) => style.target === props.target,
  );
});

const doAddStyle = () => {
  if (!addStyleId.value) return;
  styles.value = uniq(append(addStyleId.value, styles.value ?? []));
  addStyleId.value = undefined;
};

const doRemoveStyle = (styleId: string) => {
  styles.value = reject(equals(styleId), styles.value ?? []);
};

const doMoveUp = (styleId: string) => {
  const idx = indexOf(styleId, styles.value ?? []);
  // not found or at the first position
  if (idx === -1 || idx === 0) return;
  styles.value = swap(idx, idx - 1, styles.value ?? []);
};
const doMoveDown = (styleId: string) => {
  const idx = indexOf(styleId, styles.value ?? []);
  // not found or at the last position
  if (idx === -1 || idx === (styles.value ?? []).length - 1) return;
  styles.value = swap(idx, idx + 1, styles.value ?? []);
};
</script>

<style scoped lang="scss"></style>
