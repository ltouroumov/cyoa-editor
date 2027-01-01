<template>
  <section class="flex flex-col gap-2">
    <div class="flex flex-row justify-between items-center">
      <h3 class="text-xl font-bold text-primary">Special pages</h3>
      <ReadOnlyArea>
        <Button
          label="Page"
          icon="iconify solar--add-circle-line-duotone"
          severity="secondary"
          size="small"
          aria-label="New special page"
          @click="layout.addSpecialPage()"
        />
      </ReadOnlyArea>
    </div>
    <PageRow v-for="page in pages" :key="page.id" :page-id="page.id" />
  </section>
</template>

<script setup lang="ts">
import PageRow from '~/components/editor/screens/content/layout/PageRow.vue';
import ReadOnlyArea from '~/components/editor/utils/ReadOnlyArea.vue';
import { useProjectLayout } from '~/composables/editor/useProjectLayout';
import { useProjectStore } from '~/composables/editor/useProjectStore';
import { pagesOfType } from '~/lib/editor/pages';

const projectStore = useProjectStore();
const layout = useProjectLayout();

const pages = computed(() =>
  pagesOfType(
    projectStore.objects,
    projectStore.getChildren('@root'),
    'special',
  ),
);
</script>
