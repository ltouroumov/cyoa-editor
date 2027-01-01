<template>
  <Dialog
    :visible="true"
    modal
    header="Pick a page"
    class="w-96"
    @update:visible="emit('close')"
  >
    <Listbox
      :options="options"
      option-label="name"
      option-value="id"
      empty-message="Every Main page is already in the navbar."
      @update:model-value="pick($event)"
    />
  </Dialog>
</template>

<script setup lang="ts">
import { entryTitle } from '~/lib/editor/pages';
import type { PageObject } from '~/lib/types/v2/objects';

const props = defineProps<{
  pages: PageObject[];
}>();
const emit = defineEmits<{
  pick: [pageId: string];
  close: [];
}>();

const options = computed(() =>
  props.pages.map(({ id, name }) => ({
    id,
    name: entryTitle({ page: id }, name),
  })),
);

const pick = (pageId: string | null) => {
  if (pageId === null) return;
  emit('pick', pageId);
  emit('close');
};
</script>
