<template>
  <div class="notes-object">
    <div class="notes-object-header">
      <RichText :text="obj.title" />
      <AddNoteButton v-if="!hasNote && editable" @click="createNote(noteId)" />
      <RemoveNoteButton
        v-if="hasNote && editable"
        @click="removeNote(noteId)"
      />
    </div>
    <div v-if="hasNote" class="obj-note">
      <Textarea
        v-if="editable"
        v-model="buildNotes[noteId].text"
        class="note-text w-full"
        placeholder="Notes go here ..."
        @update:model-value="markNotesModified"
      ></Textarea>
      <div v-if="!editable" class="note-text">
        {{ buildNotes[noteId].text }}
      </div>
    </div>
  </div>
</template>
<script setup lang="ts">
import RichText from '~/components/viewer/utils/RichText.vue';
import { useBuildNotes } from '~/composables/viewer/useBuildNotes';
import type { ProjectObj } from '~/lib/types/v1';

const {
  buildNotes,
  hasNote: _hasNote,
  createNote,
  removeNote,
  markNotesModified,
} = useBuildNotes();

const $props = defineProps<{
  obj: ProjectObj;
  editable: boolean;
}>();

const noteId = computed(() => {
  return `obj:${$props.obj.id}`;
});
const hasNote = computed(() => {
  return _hasNote(noteId.value);
});
</script>

<style scoped lang="scss">
.notes-object {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.notes-object-header {
  display: flex;
  flex-direction: row;
  justify-content: space-between;
  align-items: stretch;
  gap: 0.5rem;
}
.note-text {
  min-height: 6rem;
  field-sizing: content;
}
</style>
