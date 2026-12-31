<template>
  <div class="row pt-2">
    <div class="col-12">
      <div class="flex flex-row gap-2">
        <InputGroup class="grow">
          <InputGroupAddon>
            <i class="iconify solar--magnifer-line-duotone"></i>
          </InputGroupAddon>
          <InputText v-model="search" placeholder="Search ..." />
        </InputGroup>
        <Button
          icon="iconify solar--filter-line-duotone"
          title="Filter"
          :severity="showDeleted ? undefined : 'secondary'"
          :outlined="!showDeleted"
          @click="filterMenu.toggle($event)"
        />
        <Menu ref="filterMenu" :popup="true" :model="filterOptions" />
      </div>
      <DataView :value="visible" data-key="id">
        <template #list="{ items }">
          <div class="flex flex-col">
            <div v-for="(item, index) in items" :key="index">
              <div
                class="flex flex-row gap-3 py-2"
                :class="{
                  'border-t border-surface-200 dark:border-surface-700':
                    index !== 0,
                }"
              >
                <div :class="{ 'opacity-60': item.deleted }">
                  <Skeleton width="10rem" height="6rem" animation="none" />
                </div>
                <div class="flex flex-col grow gap-3 min-w-0">
                  <div class="flex flex-row items-start">
                    <div
                      class="flex flex-col grow gap-1 min-w-0"
                      :class="{ 'opacity-60': item.deleted }"
                    >
                      <div class="flex flex-row flex-wrap items-center gap-2">
                        <h2
                          class="text-amber-500 text-2xl bold wrap-anywhere min-w-0"
                          :class="{
                            'hover:underline hover:cursor-pointer':
                              !item.deleted,
                          }"
                          @click="item.deleted || doLoad(item.id)"
                        >
                          {{ item.name }}
                        </h2>
                        <Tag v-if="held.has(item.id)" severity="warn">
                          {{ HELD_TEXT }}
                        </Tag>
                        <Tag v-if="item.deleted" severity="secondary">
                          {{ deletedLabel(item) }}
                        </Tag>
                      </div>
                      <span class="text-sm text-surface-500">
                        <span>
                          Last Modified:
                          {{ format(item.updatedAt, 'yyyy-MM-dd HH:mm') }}
                        </span>
                        /
                        <span>Revision: {{ item.currentVersion }}</span>
                      </span>
                      <span
                        v-if="item.author || item.version"
                        class="flex flex-row gap-3 text-sm wrap-anywhere"
                      >
                        <span v-if="item.author">by {{ item.author }}</span>
                        <span v-if="item.version">
                          Version {{ item.version }}
                        </span>
                      </span>
                      <p
                        v-if="item.description"
                        class="text-sm text-muted-color line-clamp-2 wrap-anywhere whitespace-pre-line"
                      >
                        {{ item.description }}
                      </p>
                      <div class="flex flex-row flex-wrap gap-1">
                        <Tag
                          v-for="tag in item.tags"
                          :key="tag"
                          class="max-w-full wrap-anywhere"
                        >
                          {{ tag }}
                        </Tag>
                      </div>
                    </div>
                    <div class="flex flex-row gap-1">
                      <IconButton
                        v-if="!item.deleted"
                        severity="secondary"
                        icon="iconify solar--pen-bold-duotone"
                        title="Project details"
                        :disabled="held.has(item.id)"
                        @click="openDetails(item)"
                      />
                      <IconButton
                        v-if="!item.deleted"
                        severity="secondary"
                        icon="iconify solar--file-send-line-duotone"
                        title="Import file"
                        :disabled="held.has(item.id)"
                        @click="openImport(item)"
                      />
                      <IconButton
                        v-if="item.currentVersionId"
                        severity="secondary"
                        icon="iconify solar--file-download-line-duotone"
                        title="Export"
                        @click="doDownload(item.id)"
                      />
                      <IconButton
                        v-if="!item.deleted && item.currentVersionId"
                        severity="secondary"
                        icon="iconify solar--history-line-duotone"
                        title="Version history"
                        :disabled="held.has(item.id)"
                        @click="openHistory(item)"
                      />
                      <Button
                        v-if="item.deleted"
                        severity="secondary"
                        icon="iconify solar--restart-bold"
                        label="Restore"
                        @click="doRestore(item.id)"
                      />
                      <template v-else>
                        <IconButton
                          severity="secondary"
                          icon="iconify solar--copy-bold-duotone"
                          @click="doClone(item.id)"
                        />
                        <div class="border-l border-surface-700 mx-1"></div>
                        <IconButton
                          severity="danger"
                          icon="iconify solar--trash-bin-trash-linear"
                          :disabled="held.has(item.id)"
                          @click="doDelete(item)"
                        />
                      </template>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </template>
        <template #empty>
          <div class="flex flex-col justify-center items-center">
            <span class="text-xl text-surface-500 my-5">No Projects</span>
          </div>
        </template>
      </DataView>
    </div>
  </div>
</template>

<script setup lang="ts">
import { format } from 'date-fns';
import type { MenuItem } from 'primevue/menuitem';

import { useImportDialog } from '~/composables/editor/useImportDialog';
import {
  HELD_TEXT,
  useLibraryChange,
} from '~/composables/editor/useLibraryChange';
import { useProjectDetailsDialog } from '~/composables/editor/useProjectDetailsDialog';
import { useProjectSession } from '~/composables/editor/useProjectSession';
import { useVersionHistoryDialog } from '~/composables/editor/useVersionHistoryDialog';
import { useDexie } from '~/composables/shared/useDexie';
import { useLiveQuery } from '~/composables/shared/useLiveQuery';
import {
  cloneProject,
  deleteProject,
  exportProject,
  listProjects,
  matchProjects,
  restoreProject,
} from '~/lib/editor/library';
import { heldProjects } from '~/lib/editor/projectRole';
import { downloadBlob } from '~/lib/shared/download';
import type { EditorProject } from '~/lib/shared/tables/editor_projects';

const session = useProjectSession();
const { openDetails } = useProjectDetailsDialog();
const { openImport } = useImportDialog();
const { openHistory } = useVersionHistoryDialog();
const dexie = useDexie();
const $confirm = useConfirm();
const $toast = useToast();
const { changeProject } = useLibraryChange();

/** The projects open for editing in some tab. */
const held = ref(new Set<number>());
const readHeld = async () => {
  held.value = await heldProjects();
};
onMounted(readHeld);
useIntervalFn(readHeld, 1000);

const search = ref<string>('');
// Off again each time the library is opened: the component is remounted.
const showDeleted = ref(false);
const filterMenu = ref();
const filterOptions = computed((): MenuItem[] => [
  {
    label: 'Show deleted projects',
    icon: showDeleted.value
      ? 'iconify solar--check-circle-line-duotone'
      : undefined,
    command: () => {
      showDeleted.value = !showDeleted.value;
    },
  },
]);

const projects = useLiveQuery<EditorProject[]>(() =>
  listProjects(dexie, { includeDeleted: true }),
);
// The live query only follows the database, not the search box or the menu.
const visible = computed(() =>
  matchProjects(projects.value ?? [], search.value, showDeleted.value),
);

const deletedLabel = ({ deletedAt }: EditorProject) =>
  deletedAt ? `Deleted ${format(deletedAt, 'yyyy-MM-dd')}` : 'Deleted';

/** Runs a library action, and shows why when it fails. */
const attempt = async (summary: string, action: () => Promise<unknown>) => {
  try {
    await action();
  } catch (error) {
    console.error(error);
    $toast.add({
      severity: 'error',
      summary,
      detail: error instanceof Error ? error.message : String(error),
      life: 10000,
    });
  }
};

const doLoad = async (id: number) => {
  await session.open(id);
};

const doDownload = (id: number) =>
  attempt('Could not export the project', async () => {
    const { fileName, content } = await exportProject(dexie, id);
    downloadBlob(new Blob([content], { type: 'application/json' }), fileName);
  });

const doClone = (id: number) =>
  attempt('Could not clone the project', () => cloneProject(dexie, id));

const doRestore = (id: number) =>
  attempt('Could not restore the project', () => restoreProject(dexie, id));

const doDelete = (project: EditorProject) => {
  $confirm.require({
    group: 'modal',
    icon: 'pi pi-exclamation-triangle',
    header: 'Delete project',
    message: `Delete "${project.name}"?`,
    rejectProps: {
      label: 'Cancel',
      severity: 'secondary',
      outlined: true,
    },
    acceptProps: {
      label: 'Delete',
    },
    accept: () =>
      attempt('Could not delete the project', () =>
        changeProject(project.id, () => deleteProject(dexie, project.id)),
      ),
  });
};
</script>

<style scoped lang="scss"></style>
