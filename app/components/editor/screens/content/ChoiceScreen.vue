<template>
  <ObjectEditLayout
    :id="choice.id"
    v-model:name="choice.name"
    style-title="Choice Styles"
  >
    <template #header>
      <ChoiceHeaderForm v-model="choice" />
    </template>
    <template #components-actions>
      <AddComponentButton v-model="choice" />
    </template>
    <template #components>
      <ChoiceComponentsForm v-model="choice" />
    </template>
    <template #styles>
      <ChoiceStyleForm v-model="choice" />
    </template>
  </ObjectEditLayout>
  <DataView
    :value="children"
    data-key="id"
    :dt="{ header: { padding: '1rem 0' }, content: { padding: '1rem 0' } }"
  >
    <template #header>
      <div class="flex flex-row justify-between items-center">
        <h3 class="text-xl font-bold text-primary">Addons</h3>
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
      <div class="grid grid-cols-3 gap-2">
        <AddonCard
          v-for="(item, index) in items"
          :key="index"
          :addon-id="item.id"
          :index="index as number"
        />
      </div>
    </template>
  </DataView>
</template>

<script setup lang="ts">
import { filter, includes, isEmpty, toLower } from 'ramda';

import ChoiceComponentsForm from '~/components/editor/screens/content/choice/ChoiceComponentsForm.vue';
import ChoiceHeaderForm from '~/components/editor/screens/content/choice/ChoiceHeaderForm.vue';
import ChoiceStyleForm from '~/components/editor/screens/content/choice/ChoiceStyleForm.vue';
import AddComponentButton from '~/components/editor/screens/content/object/AddComponentButton.vue';
import ObjectEditLayout from '~/components/editor/screens/content/object/ObjectEditLayout.vue';
import { useDraftObject } from '~/composables/editor/draft/useDraftObject';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { ObjectType } from '~/lib/types/v2/objects/base';

const projectStore = useProjectStore();
const props = defineProps<{
  choiceId: string;
}>();

const choice = useDraftObject(() => props.choiceId, ObjectType.choice);

const children = computed(() => {
  const _search = search.value;
  if (isEmpty(_search)) {
    return projectStore.getChildren(props.choiceId);
  } else {
    const _searchLC = toLower(_search);
    return filter(({ id }) => {
      const choice = projectStore.get(id, ObjectType.addon)!;
      return includes(_searchLC, toLower(choice.name));
    }, projectStore.getChildren(props.choiceId));
  }
});

const searchRaw = ref<string>('');
const search = refDebounced(searchRaw, 100);
</script>

<style scoped lang="scss"></style>
