<template>
  <form class="flex flex-col items-stretch gap-3" @submit.prevent="doSave">
    <Fluid class="flex flex-col gap-3">
      <IftaLabel>
        <InputText id="details-name" v-model="draft.name" />
        <label for="details-name">Title</label>
      </IftaLabel>
      <IftaLabel>
        <InputText id="details-author" v-model="draft.author" />
        <label for="details-author">Author</label>
      </IftaLabel>
      <IftaLabel>
        <InputText id="details-version" v-model="draft.version" />
        <label for="details-version">Version</label>
      </IftaLabel>
      <div class="flex flex-col gap-1">
        <label for="details-tags" class="text-sm text-muted-color">
          Tags (press Enter to add)
        </label>
        <AutoComplete
          v-model="draft.tags"
          input-id="details-tags"
          multiple
          :typeahead="false"
          @blur="addPendingTag"
        />
      </div>
      <IftaLabel>
        <Textarea
          id="details-description"
          v-model="draft.description"
          rows="5"
        />
        <label for="details-description">Description</label>
      </IftaLabel>
    </Fluid>
    <div class="flex flex-row justify-end gap-2">
      <Button
        type="button"
        severity="secondary"
        outlined
        @click="dialogRef.close()"
      >
        Cancel
      </Button>
      <Button type="submit" :disabled="!draft.name.trim() || isSaving">
        Save
      </Button>
    </div>
  </form>
</template>

<script setup lang="ts">
import { useEditorAutoSave } from '~/composables/editor/useEditorAutoSave';
import { useLibraryChange } from '~/composables/editor/useLibraryChange';
import { cleanDetails } from '~/lib/shared/projectDetails';
import type { ProjectDetails } from '~/lib/shared/tables/editor_projects';

const dialogRef = inject<any>('dialogRef');
const { saveDetails } = useEditorAutoSave();
const $toast = useToast();
const { changeProject } = useLibraryChange();

const { project } = dialogRef.value.data;
// A copy: nothing is written until Save.
const draft = ref<ProjectDetails>(cleanDetails(project));
const isSaving = ref(false);

// The tag field only adds on Enter, which would drop a tag still being typed.
const addPendingTag = (event: Event) => {
  const input = event.target as HTMLInputElement;
  const tag = input.value.trim();
  if (tag) draft.value.tags = [...draft.value.tags, tag];
  input.value = '';
};

const doSave = async () => {
  if (!draft.value.name.trim() || isSaving.value) return;
  isSaving.value = true;
  try {
    let isDone = false;
    const isAllowed = await changeProject(project.id, async () => {
      isDone = await saveDetails(project.id, draft.value);
    });
    // A refusal or a failed save has its own message.
    const isSaved = isAllowed && isDone;
    if (isSaved) dialogRef.value.close();
  } catch (error) {
    console.error(error);
    $toast.add({
      severity: 'error',
      summary: 'Could not save the project details',
      detail: error instanceof Error ? error.message : String(error),
      life: 10000,
    });
  } finally {
    isSaving.value = false;
  }
};
</script>
