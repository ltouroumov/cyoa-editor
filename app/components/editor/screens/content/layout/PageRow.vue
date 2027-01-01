<template>
  <div class="flex flex-row items-center gap-2 py-1">
    <div
      class="flex flex-row items-center gap-2 grow cursor-pointer"
      @click="open()"
    >
      <i class="iconify solar--document-text-line-duotone" />
      <span class="text-primary">{{ page.name }}</span>
      <i
        v-if="isStart"
        class="iconify solar--star-bold text-primary"
        title="Start page"
      />
      <span class="font-mono text-sm text-muted-color">{{ page.id }}</span>
    </div>
    <ReadOnlyArea>
      <slot />
    </ReadOnlyArea>
    <CardMenu
      :object-id="pageId"
      :type="EntityType.Object"
      :extra-items="menuItems"
    />
  </div>
</template>

<script setup lang="ts">
import type { MenuItem } from 'primevue/menuitem';

import CardMenu from '~/components/editor/screens/content/utils/CardMenu.vue';
import ReadOnlyArea from '~/components/editor/utils/ReadOnlyArea.vue';
import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { EntityType } from '~/lib/types/v2/base';
import { ObjectType } from '~/lib/types/v2/objects/base';

const props = defineProps<{
  pageId: string;
  menuItems?: MenuItem[];
}>();

const editorStore = useEditorStore();
const projectStore = useProjectStore();

const page = computed(() => projectStore.get(props.pageId, ObjectType.page)!);
const isStart = computed(
  () => projectStore.config.pages.start === props.pageId,
);

const open = () =>
  editorStore.pushScreen({ type: 'edit-page', pageId: props.pageId });
</script>
