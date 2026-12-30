<template>
  <div class="row pt-2">
    <div class="col-12">
      <InputGroup>
        <InputGroupAddon>
          <i class="iconify solar--magnifer-line-duotone"></i>
        </InputGroupAddon>
        <InputText v-model="search" placeholder="Search ..." />
      </InputGroup>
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
                <div>
                  <Skeleton width="10rem" height="6rem" animation="none" />
                </div>
                <div class="flex flex-col grow gap-3">
                  <div class="flex flex-row items-start">
                    <div class="flex flex-col grow gap-1">
                      <h2
                        class="text-amber-500 text-2xl bold hover:underline hover:cursor-pointer"
                        @click="doLoad(item.id)"
                      >
                        {{ item.name }}
                      </h2>
                      <span class="text-sm text-surface-500">
                        <span>
                          Last Modified:
                          {{ format(item.updatedAt, 'yyyy-MM-dd HH:mm') }}
                        </span>
                        /
                        <span>Version: {{ item.currentVersion }}</span>
                      </span>
                      <div class="flex flex-row gap-1">
                        <Tag v-for="tag in item.tags" :key="tag">{{ tag }}</Tag>
                      </div>
                    </div>
                    <div class="flex flex-row gap-1">
                      <IconButton
                        v-if="item.currentVersionId"
                        severity="secondary"
                        icon="iconify solar--file-download-line-duotone"
                        @click="doDownload(item.id)"
                      />
                      <IconButton
                        severity="secondary"
                        icon="iconify solar--copy-bold-duotone"
                        @click="doClone(item.id)"
                      />
                      <div class="border-l border-surface-700 mx-1"></div>
                      <IconButton
                        severity="danger"
                        icon="iconify solar--trash-bin-trash-linear"
                        @click="doDelete(item)"
                      />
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

import { useEditorLibrary } from '~/composables/editor/useEditorLibrary';
import { useDexie } from '~/composables/shared/useDexie';
import { useLiveQuery } from '~/composables/shared/useLiveQuery';
import {
  cloneProject,
  deleteProject,
  exportProject,
  listProjects,
  matchProjects,
} from '~/lib/editor/library';
import { downloadBlob } from '~/lib/shared/download';
import type { EditorProject } from '~/lib/shared/tables/editor_projects';

const { loadProject } = useEditorLibrary();
const dexie = useDexie();
const $confirm = useConfirm();
const $toast = useToast();

const search = ref<string>('');
const projects = useLiveQuery<EditorProject[]>(() => listProjects(dexie));
// The live query only follows the database, not the search box.
const visible = computed(() =>
  matchProjects(projects.value ?? [], search.value),
);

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
  await loadProject(id);
};

const doDownload = (id: number) =>
  attempt('Could not export the project', async () => {
    const { fileName, content } = await exportProject(dexie, id);
    downloadBlob(new Blob([content], { type: 'application/json' }), fileName);
  });

const doClone = (id: number) =>
  attempt('Could not clone the project', () => cloneProject(dexie, id));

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
        deleteProject(dexie, project.id),
      ),
  });
};
</script>

<style scoped lang="scss"></style>
