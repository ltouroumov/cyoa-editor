<template>
  <ViewMenuBar />
  <div class="project">
    <div class="rows">
      <ViewProjectRow
        v-for="row in project.rows"
        :key="row.id"
        :row="row"
        :display="display"
      />
    </div>
  </div>
  <ScrollToTopButton />
  <StyleProject :styles="project.styling" />
  <BackpackModal />
  <NotesModal />
  <SearchModal />
  <MenuModal />
  <ObjectModal />
</template>

<script setup lang="ts">
import BackpackModal from '~/components/viewer/modal/BackpackModal.vue';
import MenuModal from '~/components/viewer/modal/MenuModal.vue';
import NotesModal from '~/components/viewer/modal/NotesModal.vue';
import SearchModal from '~/components/viewer/modal/SearchModal.vue';
import StyleProject from '~/components/viewer/style/StyleProject.vue';
import ViewMenuBar from '~/components/viewer/ViewMenuBar.vue';
import { useSettingStore } from '~/composables/viewer/useSettingStore';
import type { Project } from '~/lib/types/v1';

defineProps<{
  project: Project;
}>();

const { resolveDisplaySettings } = useSettingStore();

const display = computed(() => {
  return resolveDisplaySettings();
});
</script>
<style lang="scss">
.project {
  font-family: sans-serif;
  display: flex;
  flex-direction: column;
  align-items: center;

  .rows {
    // Prevents collapsing margins
    display: flex;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: stretch;

    // Choice cards are size containers, so they add nothing to a
    // shrink-to-fit width
    width: 100%;
    max-width: 2000px;

    .project-row-wrapper {
      flex: 1 1 100%;
      min-width: 0;
    }

    @media screen and (min-width: 1201px) {
      .project-row-wrapper.half-width {
        flex: 0 0 50%;
        max-width: 50%;
      }
    }
  }
}
</style>
