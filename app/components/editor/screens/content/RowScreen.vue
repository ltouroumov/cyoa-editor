<template>
  <RowScreenHeader :row-id="rowId" />
  <DataView
    :value="children"
    data-key="id"
    :dt="{ header: { padding: '1rem 0' }, content: { padding: '1rem 0' } }"
  >
    <template #header>
      <div class="flex flex-row justify-between items-center">
        <h3 class="text-xl font-bold text-primary">Choices</h3>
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
      <div class="grid grid-cols-60 gap-2">
        <div
          v-for="(item, index) in items"
          :key="index"
          class="flex flex-col"
          :class="`col-span-${item.layout?.width ?? row.layout?.itemWidth ?? 12}`"
        >
          <ButtonCard
            v-if="isButton(item.id)"
            :button-id="item.id"
            :index="index as number"
          />
          <ChoiceCard
            v-else
            :choice-id="item.id"
            :parent-id="rowId"
            :index="index as number"
          />
        </div>
      </div>
    </template>
  </DataView>
</template>

<script setup lang="ts">
import { filter, includes, isEmpty, toLower } from 'ramda';

import ButtonCard from '~/components/editor/screens/content/ButtonCard.vue';
import RowScreenHeader from '~/components/editor/screens/content/RowScreenHeader.vue';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { ObjectType } from '~/lib/types/v2/objects/base';

const projectStore = useProjectStore();
const props = defineProps<{
  rowId: string;
}>();

const row = computed(() => {
  return projectStore.get(props.rowId, ObjectType.row)!;
});

const children = computed(() => {
  const _search = search.value;
  if (isEmpty(_search)) {
    return projectStore.getChildren(props.rowId);
  } else {
    const _searchLC = toLower(_search);
    return filter(({ id }) => {
      return includes(_searchLC, toLower(projectStore.getName(id)));
    }, projectStore.getChildren(props.rowId));
  }
});

const isButton = (id: string) =>
  projectStore.getObject(id)?.type === ObjectType.button;

const searchRaw = ref<string>('');
const search = refDebounced(searchRaw, 100);

const dataRows = computed(() => {
  const itemWidth = row.value.layout.itemWidth;
  // Compute the number of items in a row
  const itemWidthFracInv = 60 / itemWidth;
  // Show 4 rows of items
  return itemWidthFracInv * 4;
});
</script>

<style scoped lang="scss"></style>
