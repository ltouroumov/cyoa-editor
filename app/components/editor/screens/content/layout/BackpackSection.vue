<template>
  <section class="flex flex-col gap-2">
    <div class="flex flex-row justify-between items-center gap-2">
      <h3 class="text-xl font-bold text-primary">Backpack</h3>
      <ReadOnlyArea class="flex flex-row items-center gap-2">
        <label for="backpackWidth" class="text-muted-color">Width</label>
        <InputNumber
          :key="widthRevision"
          input-id="backpackWidth"
          :model-value="backpack.width ?? null"
          :use-grouping="false"
          placeholder="Default"
          size="small"
          @update:model-value="setWidth($event)"
        />
        <Button
          label="Tab"
          icon="iconify solar--add-circle-line-duotone"
          severity="secondary"
          size="small"
          @click="layout.addBackpackTab()"
        />
      </ReadOnlyArea>
    </div>

    <Tree
      :value="nodes"
      :draggable-nodes="!editorStore.readOnly"
      :droppable-nodes="!editorStore.readOnly"
      draggable-scope="backpack"
      droppable-scope="backpack"
      validate-drop
      class="p-0"
      :pt="{ nodeLabel: { class: 'grow' } }"
      @node-drop="onDrop"
    >
      <template #default="{ node }">
        <div class="flex flex-row items-center gap-2">
          <i
            v-if="!editorStore.readOnly"
            class="iconify solar--hamburger-menu-linear text-muted-color cursor-grab"
          />
          <div
            class="flex flex-row items-center gap-2 grow cursor-pointer"
            @click="open(node.data.page)"
          >
            <span class="text-primary">
              {{ entryTitle(node.data, pageName(node.data.page)) }}
            </span>
            <span v-if="node.data.label" class="text-sm text-muted-color">
              {{ pageName(node.data.page) }}
            </span>
          </div>
          <ReadOnlyArea>
            <IconButton
              icon="iconify solar--menu-dots-bold-duotone"
              severity="secondary"
              variant="outlined"
              size="small"
              aria-label="Tab menu"
              @click.stop="openMenu($event, node.data)"
            />
          </ReadOnlyArea>
        </div>
      </template>
    </Tree>

    <div v-if="unplaced.length > 0" class="flex flex-col">
      <h4 class="font-bold text-muted-color">Not in the backpack</h4>
      <PageRow v-for="page in unplaced" :key="page.id" :page-id="page.id">
        <Button
          label="Add as tab"
          severity="secondary"
          size="small"
          @click="layout.addAsTab(page.id)"
        />
      </PageRow>
    </div>

    <Menu ref="menu" :model="menuItems" popup />
    <EntryLabelDialog
      v-if="renaming"
      header="Rename label"
      :initial="renaming.label"
      allow-blank
      @save="layout.setTabLabel(renaming.page, $event)"
      @close="renaming = null"
    />
  </section>
</template>

<script setup lang="ts">
import type { MenuItem } from 'primevue/menuitem';
import type { TreeNodeDropEvent } from 'primevue/tree';

import EntryLabelDialog from '~/components/editor/screens/content/layout/EntryLabelDialog.vue';
import PageRow from '~/components/editor/screens/content/layout/PageRow.vue';
import ReadOnlyArea from '~/components/editor/utils/ReadOnlyArea.vue';
import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectLayout } from '~/composables/editor/useProjectLayout';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { entryTitle, pagesOfType } from '~/lib/editor/pages';
import type { BackpackTab } from '~/lib/types/v2';
import { ObjectType } from '~/lib/types/v2/objects/base';

const editorStore = useEditorStore();
const projectStore = useProjectStore();
const layout = useProjectLayout();

const backpack = computed(() => projectStore.config.backpack);
// A refused width leaves the stored one as it was, so the field is made again
// to show it.
const widthRevision = ref(0);
const setWidth = (width: number | null) => {
  layout.setBackpackWidth(width);
  if (width !== null && width <= 0) widthRevision.value++;
};

const nodes = computed(() =>
  backpack.value.tabs.map((tab) => ({ key: tab.page, data: tab })),
);

const onDrop = ({ dragNode, dropNode, dropPosition }: TreeNodeDropEvent) => {
  if (dropNode) layout.moveTab(dragNode.key, dropNode.key, dropPosition);
};

const pageName = (pageId: string): string | undefined =>
  projectStore.get(pageId, ObjectType.page)?.name;

const open = (pageId: string) => {
  if (pageName(pageId) === undefined) return;
  editorStore.pushScreen({ type: 'edit-page', pageId });
};

const unplaced = computed(() => {
  const placed = new Set(backpack.value.tabs.map((tab) => tab.page));
  return pagesOfType(
    projectStore.objects,
    projectStore.getChildren('@root'),
    'backpack',
  ).filter((page) => !placed.has(page.id));
});

const renaming = ref<BackpackTab | null>(null);

const menu = ref();
const menuItems = ref<MenuItem[]>([]);
const openMenu = (event: Event, tab: BackpackTab) => {
  menuItems.value = [
    {
      label: 'Rename label',
      icon: 'iconify solar--pen-line-duotone',
      command: () => {
        renaming.value = tab;
      },
    },
    {
      label: 'Remove from backpack',
      icon: 'iconify solar--trash-bin-trash-line-duotone',
      disabled: backpack.value.tabs.length === 1,
      command: () => layout.removeTab(tab.page),
    },
  ];
  menu.value.toggle(event);
};

// Another tab took over: nothing entered now could be saved.
watch(
  () => editorStore.readOnly,
  (readOnly) => {
    if (readOnly) renaming.value = null;
  },
);
</script>
