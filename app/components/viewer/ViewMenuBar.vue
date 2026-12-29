<template>
  <Toolbar
    class="sticky-top sticky top-0 z-50 md:h-12 h-24"
    :dt="{ padding: '0.3rem', border: { radius: 0, color: null } }"
    :pt="{
      root: 'grid md:grid-cols-3 md:grid-rows-1 grid-cols-2 grid-rows-2 gap-2',
      center: 'justify-self-center order-3 md:order-2 col-span-2 md:col-span-1',
      start: 'justify-self-start order-1 md:order-1',
      end: 'justify-self-end order-2 md:order-3',
    }"
  >
    <template #start>
      <div class="flex flex-row items-center">
        <Button
          variant="text"
          icon="iconify solar--hamburger-menu-outline"
          severity="contrast"
          :dt="MenuButtonDT"
          :pt="MenuButtonPT"
          @click="toggleProjectMenu()"
        />
        <UpdateButton :dt="MenuButtonDT" :pt="MenuButtonPT" />
      </div>
    </template>
    <template #center>
      <ViewScoreStatus short class="item-scores" />
    </template>
    <template #end>
      <div class="flex gap-1 items-center">
        <Button
          variant="text"
          severity="contrast"
          :dt="MenuButtonDT"
          :pt="MenuButtonPT"
          icon="iconify solar--backpack-outline"
          @click="toggleBackpack()"
        />
        <Button
          variant="text"
          severity="contrast"
          :dt="MenuButtonDT"
          :pt="MenuButtonPT"
          icon="iconify solar--notes-outline"
          @click="toggleNotes()"
        />
        <Button
          v-if="hasLoadedBuild"
          variant="text"
          severity="contrast"
          :dt="MenuButtonDT"
          :pt="MenuButtonPT"
          icon="iconify solar--diskette-outline"
          @click="updateCurrentBuild($event)"
        />
        <SearchField />
      </div>
    </template>
  </Toolbar>
</template>

<script setup lang="ts">
import { useConfirm } from 'primevue/useconfirm';
import { useToast } from 'primevue/usetoast';
import { isNotNil } from 'ramda';

import UpdateButton from '~/components/viewer/menu/UpdateButton.vue';
import ViewScoreStatus from '~/components/viewer/ViewScoreStatus.vue';
import { useBuildLibrary } from '~/composables/viewer/useBuildLibrary';
import { useViewerProjectRefs } from '~/composables/viewer/useViewerProjectStore';
import { useViewerStore } from '~/composables/viewer/useViewerStore';

const { toggleBackpack, toggleSearch, toggleProjectMenu, toggleNotes } =
  useViewerStore();
const { buildData } = useViewerProjectRefs();
const $lib = useBuildLibrary();
const $confirm = useConfirm();
const $toast = useToast();

const MenuButtonDT = {
  padding: { x: '0.25rem', y: '0.25rem' },
  border: { radius: '0.10rem' },
};
const MenuButtonPT = {
  icon: { class: 'size-5' },
};

const hasLoadedBuild = computed(() => {
  return isNotNil(buildData.value);
});

const updateCurrentBuild = async ($event: any) => {
  if (isNotNil(buildData.value)) {
    $confirm.require({
      target: $event.currentTarget,
      message: 'Overwrite your saved build?',
      icon: 'pi pi-exclamation-triangle',
      group: 'popup',
      rejectProps: {
        label: 'Cancel',
        severity: 'secondary',
        outlined: true,
      },
      acceptProps: {
        label: 'Save',
      },
      accept: async () => {
        const name = buildData.value?.name;
        const result = await $lib.saveLoadedBuild();
        $toast.add({
          severity: result === 'saved' ? 'info' : 'warn',
          summary: {
            saved: `Build Updated ${name}`,
            empty: 'Nothing selected, build not saved',
            missing: 'That saved build no longer exists',
          }[result],
          life: result === 'saved' ? 1000 : 3000,
        });
      },
    });
  }
};
</script>

<style scoped lang="scss">
// The bar has a fixed height, so the project's vertical spacing is capped here
.item-scores.score-strip {
  margin-block: 0;
  padding-block: min(var(--bar-padding, 0px), 0.25rem);

  :deep(.score) {
    margin-block: 0;
    padding-block: min(var(--bar-text-padding, 0px), 0.5rem);
  }
}
</style>
