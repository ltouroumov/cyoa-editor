<template>
  <ProjectViewWrapper />
  <ProjectMenu v-if="store.status === 'empty'" class="pb-4" />

  <Toast />
  <ConfirmPopup group="popup" />
  <ConfirmDialog group="modal" />
  <DynamicDialog />
</template>

<script setup lang="ts">
import { definePageMeta } from '#imports';
import ProjectViewWrapper from '~/components/viewer/ProjectViewWrapper.vue';
import { useSettingRefs } from '~/composables/viewer/useSettingStore';
import { setupLibrary } from '~/composables/viewer/useViewerLibrary';
import { useViewerProjectRefs } from '~/composables/viewer/useViewerProjectStore';
import { shouldWarnOnUnload } from '~/lib/viewer/appUpdate';

const { store, buildModified } = useViewerProjectRefs();
const { lightThemeUI } = useSettingRefs();

definePageMeta({
  layout: false,
});

// Run the library setup on page load
await setupLibrary();

function setBodyTheme(lightTheme: boolean) {
  if (lightTheme) {
    document.documentElement.classList.remove('dark-theme');
    document.documentElement.classList.add('light-theme');
  } else {
    document.documentElement.classList.remove('light-theme');
    document.documentElement.classList.add('dark-theme');
  }
}

onMounted(() => {
  window.addEventListener('beforeunload', (event: BeforeUnloadEvent) => {
    if (shouldWarnOnUnload(buildModified.value)) {
      event.preventDefault();
      return true;
    } else {
      return false;
    }
  });

  const lightTheme = lightThemeUI.value;
  setBodyTheme(lightTheme);
});

watch(
  () => lightThemeUI.value,
  (newValue: boolean) => {
    setBodyTheme(newValue);
  },
);
</script>

<style lang="scss">
html {
  font-size: 16px;
}

.dialog-container {
  min-height: 50vh;
  margin-top: 5em;

  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;

  .dialog {
    border: 2px solid black;
    border-radius: 10px;
    padding: 10px;
  }
}

@media screen and (max-width: 768px) {
  .dialog {
    width: 100% !important;
    max-width: 100%;
  }
}
</style>
