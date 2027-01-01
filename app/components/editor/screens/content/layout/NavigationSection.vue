<template>
  <section class="flex flex-col gap-2">
    <div class="flex flex-row justify-between items-center">
      <h3 class="text-xl font-bold text-primary">Navigation</h3>
      <ReadOnlyArea class="flex flex-row gap-2">
        <Button
          label="Page"
          icon="iconify solar--add-circle-line-duotone"
          severity="secondary"
          size="small"
          @click="layout.addNavigationPage()"
        />
        <Button
          label="Heading"
          icon="iconify solar--add-circle-line-duotone"
          severity="secondary"
          size="small"
          @click="addHeading()"
        />
      </ReadOnlyArea>
    </div>

    <Tree
      :value="nodes"
      :expanded-keys="expandedKeys"
      :draggable-nodes="!editorStore.readOnly"
      :droppable-nodes="!editorStore.readOnly"
      draggable-scope="navigation"
      droppable-scope="navigation"
      validate-drop
      class="p-0"
      :pt="{ nodeLabel: { class: 'grow' } }"
      @update:expanded-keys="setExpanded"
      @node-drop="onDrop"
    >
      <template #default="{ node }">
        <div class="flex flex-row items-center gap-2">
          <i
            v-if="!editorStore.readOnly"
            class="iconify solar--hamburger-menu-linear text-muted-color cursor-grab"
          />
          <div
            class="flex flex-row items-center gap-2 grow"
            :class="{ 'cursor-pointer': node.data.page }"
            @click="open(node.data.page)"
          >
            <span class="text-primary">
              {{ entryTitle(node.data, pageName(node.data.page)) }}
            </span>
            <i
              v-if="node.data.page === projectStore.config.pages.start"
              class="iconify solar--star-bold text-primary"
              title="Start page"
            />
            <span v-if="!node.data.page" class="text-sm text-muted-color">
              heading
            </span>
            <span v-else-if="node.data.label" class="text-sm text-muted-color">
              {{ pageName(node.data.page) }}
            </span>
          </div>
          <ReadOnlyArea>
            <IconButton
              icon="iconify solar--menu-dots-bold-duotone"
              severity="secondary"
              variant="outlined"
              size="small"
              aria-label="Entry menu"
              @click.stop="openMenu($event, node.data)"
            />
          </ReadOnlyArea>
        </div>
      </template>
    </Tree>

    <div v-if="unplaced.length > 0" class="flex flex-col">
      <h4 class="font-bold text-muted-color">Not in navigation</h4>
      <PageRow
        v-for="page in unplaced"
        :key="page.id"
        :page-id="page.id"
        :menu-items="startItems(page.id)"
      >
        <Button
          label="Add to navbar"
          severity="secondary"
          size="small"
          @click="layout.addToNavigation(page.id)"
        />
      </PageRow>
    </div>

    <Menu ref="menu" :model="menuItems" popup />
    <EntryLabelDialog
      v-if="labelDialog"
      :header="labelDialog.header"
      :initial="labelDialog.initial"
      :allow-blank="labelDialog.allowBlank"
      @save="labelDialog.save($event)"
      @close="labelDialog = null"
    />
    <PagePickerDialog
      v-if="pickPage"
      :pages="unplaced"
      @pick="pickPage($event)"
      @close="pickPage = null"
    />
  </section>
</template>

<script setup lang="ts">
import type { MenuItem } from 'primevue/menuitem';
import type { TreeNodeDropEvent } from 'primevue/tree';
import type { TreeNode } from 'primevue/treenode';

import EntryLabelDialog from '~/components/editor/screens/content/layout/EntryLabelDialog.vue';
import PagePickerDialog from '~/components/editor/screens/content/layout/PagePickerDialog.vue';
import PageRow from '~/components/editor/screens/content/layout/PageRow.vue';
import ReadOnlyArea from '~/components/editor/utils/ReadOnlyArea.vue';
import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectLayout } from '~/composables/editor/useProjectLayout';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { entryTitle, navigationPageIds, pagesOfType } from '~/lib/editor/pages';
import type { NavigationEntry } from '~/lib/types/v2';
import { ObjectType } from '~/lib/types/v2/objects/base';

const editorStore = useEditorStore();
const projectStore = useProjectStore();
const layout = useProjectLayout();

const navigation = computed(() => projectStore.config.pages.navigation);

// Fresh objects each time: the tree never gets to change the stored entries.
const toNodes = (entries: NavigationEntry[]): TreeNode[] =>
  entries.map((entry) => ({
    key: entry.id,
    data: entry,
    children: toNodes(entry.children ?? []),
  }));
const nodes = computed(() => toNodes(navigation.value));

// Open unless closed by hand, so that new and moved entries are seen.
const collapsed = ref(new Set<string>());
const allKeys = (list: TreeNode[]): string[] =>
  list.flatMap((node) => [node.key, ...allKeys(node.children ?? [])]);
const expandedKeys = computed(() =>
  Object.fromEntries(
    allKeys(nodes.value)
      .filter((key) => !collapsed.value.has(key))
      .map((key) => [key, true]),
  ),
);
const setExpanded = (keys: Record<string, boolean>) => {
  collapsed.value = new Set(allKeys(nodes.value).filter((key) => !keys[key]));
};

const onDrop = ({ dragNode, dropNode, dropPosition }: TreeNodeDropEvent) => {
  if (dropNode) layout.moveEntry(dragNode.key, dropNode.key, dropPosition);
};

const pageName = (pageId: string | undefined): string | undefined =>
  pageId === undefined
    ? undefined
    : projectStore.get(pageId, ObjectType.page)?.name;

const open = (pageId: string | undefined) => {
  if (pageId === undefined || pageName(pageId) === undefined) return;
  editorStore.pushScreen({ type: 'edit-page', pageId });
};

const unplaced = computed(() => {
  const placed = new Set(navigationPageIds(navigation.value));
  return pagesOfType(
    projectStore.objects,
    projectStore.getChildren('@root'),
    'main',
  ).filter((page) => !placed.has(page.id));
});

const labelDialog = ref<{
  header: string;
  initial?: string;
  allowBlank: boolean;
  save: (label: string) => void;
} | null>(null);
const pickPage = shallowRef<((pageId: string) => void) | null>(null);

const addHeading = () => {
  labelDialog.value = {
    header: 'New heading',
    allowBlank: false,
    save: layout.addHeading,
  };
};

const startItems = (pageId: string): MenuItem[] =>
  pageId === projectStore.config.pages.start
    ? []
    : [
        {
          label: 'Set as start page',
          icon: 'iconify solar--star-line-duotone',
          command: () => layout.setStartPage(pageId),
        },
      ];

const menu = ref();
const menuItems = ref<MenuItem[]>([]);
const openMenu = (event: Event, entry: NavigationEntry) => {
  const { id, page, label } = entry;
  menuItems.value = [
    {
      label: 'Rename label',
      icon: 'iconify solar--pen-line-duotone',
      command: () => {
        labelDialog.value = {
          header: 'Rename label',
          initial: label,
          allowBlank: page !== undefined,
          save: (value) => layout.setEntryLabel(id, value),
        };
      },
    },
    {
      label: page === undefined ? 'Set page' : 'Change page',
      icon: 'iconify solar--document-text-line-duotone',
      command: () => {
        pickPage.value = (pageId) => layout.setEntryPage(id, pageId);
      },
    },
    ...(page === undefined
      ? []
      : [
          {
            label: 'Remove page',
            icon: 'iconify solar--close-circle-line-duotone',
            command: () => layout.clearEntryPage(id),
          },
          ...startItems(page),
        ]),
    {
      label: 'Remove from navbar',
      icon: 'iconify solar--trash-bin-trash-line-duotone',
      command: () => layout.removeEntry(id),
    },
  ];
  menu.value.toggle(event);
};

// Another tab took over: nothing entered now could be saved.
watch(
  () => editorStore.readOnly,
  (readOnly) => {
    if (!readOnly) return;
    labelDialog.value = null;
    pickPage.value = null;
  },
);
</script>
