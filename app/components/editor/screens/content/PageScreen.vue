<template>
  <div class="flex flex-col gap-2">
    <ReadOnlyArea class="grid grid-cols-1 md:grid-cols-3 gap-2">
      <div class="grid grid-cols-form gap-2 items-center">
        <label class="font-bold" for="pageName">Name</label>
        <InputText v-model="page.name" fluid />
        <label class="font-bold" for="pageType">Type</label>
        <Select
          v-model="page.pageType"
          label-id="pageType"
          :options="PAGE_TYPES"
          option-label="label"
          option-value="value"
          :disabled="uses.length > 0"
          fluid
        />
        <small v-if="uses.length > 0" class="col-span-2 text-muted-color">
          Used in: {{ uses.map((use) => PLACES[use]).join(', ') }}. Remove it
          there to change the type or delete the page.
        </small>
      </div>
      <div>Layout</div>
      <div>Style</div>
      <Fluid class="md:col-span-3">
        <div class="border-b border-surface-700 pb-1 mb-2">
          <div class="text-xl font-bold text-primary">Requirements</div>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
          <ObjectConditionField
            v-model="page.requirements.display"
            label="Display Condition"
            empty-text="Always Visible"
            :dialog-title="`Edit Requirements for ${page.name}`"
          />
          <ObjectConditionField
            v-model="page.requirements.choices"
            label="Choice Condition"
            empty-text="Always Enabled"
            :dialog-title="`Edit Requirements for ${page.name}`"
          />
        </div>
      </Fluid>
    </ReadOnlyArea>
    <DataView
      :value="children"
      data-key="id"
      :dt="{ header: { padding: '1rem 0' } }"
    >
      <template #header>
        <div class="flex flex-row justify-between items-center">
          <h3 class="text-xl font-bold text-primary">Rows</h3>
          <InputGroup class="w-auto min-w-8">
            <InputGroupAddon>
              <i class="iconify solar--filter-line-duotone" />
            </InputGroupAddon>
            <InputText v-model="searchRaw" size="small" />
            <InputGroupAddon>
              <Button
                icon="iconify solar--close-circle-line-duotone"
                severity="secondary"
                @click="searchRaw = ''"
              />
            </InputGroupAddon>
          </InputGroup>
        </div>
      </template>
      <template #list="{ items }">
        <div class="flex flex-col">
          <RowCard
            v-for="(item, index) in items"
            :key="index"
            :row-id="item.id"
            :index="index as number"
            :class="{
              'border-t border-surface-200 dark:border-surface-700':
                index !== 0,
            }"
          />
        </div>
      </template>
    </DataView>
  </div>
</template>

<script setup lang="ts">
import { filter, includes, isEmpty, toLower } from 'ramda';

import ObjectConditionField from '~/components/editor/screens/content/object/ObjectConditionField.vue';
import ReadOnlyArea from '~/components/editor/utils/ReadOnlyArea.vue';
import { useDraftObject } from '~/composables/editor/draft/useDraftObject';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { type PageUse, pageUses } from '~/lib/editor/pages';
import { ObjectType } from '~/lib/types/v2/objects/base';
import type { PageType } from '~/lib/types/v2/objects/page';

const projectStore = useProjectStore();
const props = defineProps<{
  pageId: string;
}>();

const page = useDraftObject(() => props.pageId, ObjectType.page);

const PAGE_TYPES: { label: string; value: PageType }[] = [
  { label: 'Main', value: 'main' },
  { label: 'Special', value: 'special' },
  { label: 'Backpack', value: 'backpack' },
];
const PLACES: Record<PageUse, string> = {
  navigation: 'the navigation',
  backpack: 'the backpack',
  start: 'the start page',
};
const uses = computed(() => pageUses(projectStore.config, props.pageId));

const children = computed(() => {
  const _search = search.value;
  if (isEmpty(_search)) {
    return projectStore.getChildren(props.pageId);
  } else {
    const _searchLC = toLower(_search);
    return filter(({ id }) => {
      const row = projectStore.get(id, ObjectType.row)!;
      return includes(_searchLC, toLower(row.name));
    }, projectStore.getChildren(props.pageId));
  }
});

const searchRaw = ref<string>('');
const search = refDebounced(searchRaw, 100);
</script>

<style scoped lang="scss"></style>
