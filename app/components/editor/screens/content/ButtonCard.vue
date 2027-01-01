<template>
  <div class="flex flex-col gap-2 rounded border border-surface-700 p-2">
    <div class="flex flex-row justify-between items-center">
      <ReadOnlyArea>
        <ChoiceMove :choice-id="buttonId" :index="index" />
      </ReadOnlyArea>
      <CardMenu :object-id="buttonId" :type="EntityType.Object" />
    </div>
    <div
      class="flex flex-row items-center gap-2 cursor-pointer group"
      @click="editButton()"
    >
      <i class="iconify solar--cursor-square-line-duotone"></i>
      <div class="text-primary text-xl font-bold grow group-hover:underline">
        {{ button.name }}
      </div>
      <div class="text-surface-500 text-sm">{{ button.id }}</div>
    </div>
    <div class="text-sm text-muted-color">
      <span class="font-bold">Action:</span> {{ action ?? 'none' }}
    </div>
  </div>
</template>

<script setup lang="ts">
import ChoiceMove from '~/components/editor/screens/content/choice/ChoiceMove.vue';
import CardMenu from '~/components/editor/screens/content/utils/CardMenu.vue';
import ReadOnlyArea from '~/components/editor/utils/ReadOnlyArea.vue';
import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { EntityType } from '~/lib/types/v2/base';
import type { ButtonObject } from '~/lib/types/v2/objects';
import { ObjectType } from '~/lib/types/v2/objects/base';
import { BUTTON_ACTIONS } from '~/lib/types/v2/objects/components/choice';

const editorStore = useEditorStore();
const projectStore = useProjectStore();

const props = defineProps<{
  buttonId: string;
  index: number;
}>();

const button = computed((): ButtonObject => {
  return projectStore.get(props.buttonId, ObjectType.button)!;
});

function editButton() {
  editorStore.pushScreen({
    type: 'edit-button',
    buttonId: button.value.id,
  });
}

const action = computed(() =>
  BUTTON_ACTIONS.find((type) => type in button.value.components),
);
</script>

<style scoped lang="scss"></style>
