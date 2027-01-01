<template>
  <Dialog
    v-model:visible="editorStore.showOmniBar"
    :dismissable-mask="true"
    pt:root:class="!border-0 !bg-transparent"
    pt:mask:class="bg-surface-900/60 backdrop-blur-sm"
  >
    <template #container="{}">
      <div class="flex flex-col gap-2 w-[90vw] md:w-[40rem]">
        <InputGroup>
          <InputText
            ref="searchBar"
            v-model="searchRaw"
            autofocus="true"
            placeholder="Search in project ..."
            @keydown.down.prevent="move(1)"
            @keydown.up.prevent="move(-1)"
            @keydown.enter.prevent="openSelected"
          />
          <InputGroupAddon>
            <i class="iconify solar--magnifer-line-duotone"></i>
          </InputGroupAddon>
        </InputGroup>
        <div
          class="flex flex-col h-[20rem] overflow-y-auto bg-surface-800 rounded-md"
        >
          <div
            v-if="message"
            class="flex flex-row h-full justify-center items-center text-stone-500"
          >
            {{ message }}
          </div>
          <template v-else>
            <template v-for="group in groups" :key="group.title">
              <h2
                class="text-stone-500 font-bold px-4 py-2 border-b border-surface-700"
              >
                {{ group.title }}
              </h2>
              <div
                v-for="(hit, index) in group.hits"
                :key="`${hit.kind}:${hit.id}`"
                :ref="(el) => setRow(group.offset + index, el)"
                class="px-4 py-2 cursor-pointer border-b border-surface-700"
                :class="{
                  'bg-surface-700': selected === group.offset + index,
                }"
                @mousemove="selected = group.offset + index"
                @click="openResult(hit)"
              >
                <div class="flex flex-row gap-2 items-center">
                  <div class="grow truncate">{{ hit.label }}</div>
                  <div class="text-surface-500 text-sm italic">
                    {{ hit.kind }}
                  </div>
                  <div class="text-surface-500 text-sm">{{ hit.id }}</div>
                </div>
                <div v-if="hit.snippet" class="text-sm text-muted-color">
                  {{ hit.snippet }}
                </div>
              </div>
              <div v-if="group.more > 0" class="px-4 py-2 text-stone-500">
                + {{ group.more }} more
              </div>
            </template>
          </template>
        </div>
      </div>
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import { InputText } from 'primevue';

import { useEditorStore } from '~/composables/editor/useEditorStore';
import { useProjectSearch } from '~/composables/editor/useProjectSearch';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { resultLocation } from '~/lib/editor/projectSearch/location';
import type { SearchHit } from '~/lib/editor/projectSearch/match';
import SearchWorker from '~/lib/editor/projectSearch/worker?worker';

const editorStore = useEditorStore();
const projectStore = useProjectStore();

const searchBar = ref();
const searchRaw = ref<string>('');

const { results, preparing, error } = useProjectSearch(
  toRef(() => editorStore.showOmniBar),
  // Not debounced: what is listed, and opened by Enter, must match what is typed.
  searchRaw,
  () => new SearchWorker(),
);

watch(
  [searchBar, () => editorStore.showOmniBar],
  ([searchBarV, showOmniBarV]) => {
    if (showOmniBarV && searchBarV) {
      searchRaw.value = '';
      searchBarV.$el.focus();
    }
  },
);

/** What to show instead of results. */
const message = computed(() => {
  if (error.value) return error.value;
  if (searchRaw.value.trim() === '') return 'Type to start searching ...';
  if (preparing.value || !results.value) return 'Preparing search…';
  if (results.value.nameCount + results.value.textCount === 0) {
    return 'No results';
  }
  return null;
});

const groups = computed(() => {
  if (!results.value) return [];
  const { names, nameCount, text, textCount } = results.value;
  return [
    { title: 'Names', hits: names, offset: 0, more: nameCount - names.length },
    {
      title: 'In text',
      hits: text,
      offset: names.length,
      more: textCount - text.length,
    },
  ].filter((group) => group.hits.length > 0);
});

const hits = computed(() => groups.value.flatMap((group) => group.hits));
const selected = ref(0);
watch(results, () => (selected.value = 0));

const rows: HTMLElement[] = [];
function setRow(index: number, el: unknown) {
  if (el) rows[index] = el as HTMLElement;
}

function move(delta: number) {
  const last = Math.max(0, hits.value.length - 1);
  selected.value = Math.min(last, Math.max(0, selected.value + delta));
  nextTick(() => rows[selected.value]?.scrollIntoView({ block: 'nearest' }));
}

function openSelected(event: KeyboardEvent) {
  // Enter also confirms an input method's composition.
  if (event.isComposing || message.value) return;
  const hit = hits.value[selected.value];
  if (hit) openResult(hit);
}

function openResult(hit: SearchHit) {
  const { root, stack } = resultLocation(projectStore, hit);
  editorStore.root = root;
  editorStore.stack = stack;
  editorStore.showOmniBar = false;
}
</script>

<style scoped lang="scss"></style>
